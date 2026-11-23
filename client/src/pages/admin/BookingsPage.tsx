import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockBookings, BOOKING_STATUSES } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { CalendarCheck } from "lucide-react";

export const BookingsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [bookings] = useState(mockBookings);
    const [selectedBooking, setSelectedBooking] = useState<Record<
        string,
        any
    > | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);

    const columns = [
        { key: "id", label: "Booking ID", isMono: true },
        { key: "customer", label: "Customer" },
        { key: "provider", label: "Technician" },
        { key: "service", label: "Service Item" },
        { key: "date", label: "Booking Date" },
        { key: "amount", label: "Total (₹)" },
        { key: "paymentStatus", label: "Payment" },
        { key: "bookingStatus", label: "Lifecycle Stage" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedBooking(row);
        setIsDrawerOpen(true);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                    Bookings &amp; Job Lifecycle
                </h1>
                <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                    Track end-to-end 10-stage execution from initial request to
                    rating completion
                </p>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Bookings"
                    value="4,920"
                    change="+18.4% MoM"
                    isPositive={true}
                    icon="CalendarCheck"
                    subtext="Cumulative platform jobs"
                />
                <StatCard
                    title="In Progress Today"
                    value="28 Jobs"
                    change="Active field visits"
                    isPositive={true}
                    icon="Clock"
                    subtext="Underway in Dinhata"
                />
                <StatCard
                    title="Completed &amp; Settled"
                    value="4,680"
                    change="95.1% success rate"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Fully verified"
                />
                <StatCard
                    title="Cancellations"
                    value="212"
                    change="4.3% platform low"
                    isPositive={true}
                    icon="XCircle"
                    subtext="Automatic refunds"
                />
            </div>

            {/* 10-Stage Lifecycle Visual Pipeline */}
            <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-3 transition-colors">
                <div className="flex items-center justify-between border-b border-[#E9E5DD] dark:border-[#1E344F] pb-2">
                    <h3 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wide flex items-center gap-2">
                        <CalendarCheck className="w-4 h-4 text-[#C6A56B]" />
                        NEXORA 10-Stage Booking Execution Architecture
                    </h3>
                    <span className="text-[11px] text-[#83918D] font-medium hidden sm:inline">
                        Automated SMS &amp; Socket.IO state transitions
                    </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5 text-center pt-2">
                    {BOOKING_STATUSES.map((status, index) => (
                        <div
                            key={status}
                            className={`p-2 rounded-lg border text-[11px] flex flex-col justify-between ${
                                status === "CANCELLED"
                                    ? "border-[#FEE2E2] dark:border-[#DC2626]/30 bg-[#FFF5F5] dark:bg-[#DC2626]/10 text-[#DC2626] dark:text-[#F87171]"
                                    : "border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1]"
                            }`}
                        >
                            <span className="font-bold text-[10px] text-[#83918D]">
                                {status === "CANCELLED"
                                    ? "ALT"
                                    : `0${index + 1}`}
                            </span>
                            <span
                                className="font-semibold truncate mt-1 text-[10px]"
                                title={status}
                            >
                                {status.replace(/_/g, " ")}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Data Table */}
            <DataTable
                title="Complete Bookings Ledger"
                subtitle="Chronological list of all on-demand customer bookings"
                columns={columns}
                rows={bookings}
                filterKey="bookingStatus"
                filterOptions={[
                    { value: "RATING_COMPLETED", label: "Rating Completed" },
                    { value: "SERVICE_STARTED", label: "Service Started" },
                    { value: "PROVIDER_ARRIVED", label: "Provider Arrived" },
                    { value: "PAYMENT_COMPLETED", label: "Payment Completed" },
                    {
                        value: "CUSTOMER_CONFIRMED",
                        label: "Customer Confirmed",
                    },
                    { value: "CANCELLED", label: "Cancelled" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast("Exported bookings ledger to CSV.", "info")
                }
                actionLabel="Inspect Job"
            />

            {/* Detail Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Booking Dossier &amp; Lifecycle"
                subtitle={`Booking Ref: ${selectedBooking?.id || ""}`}
                data={selectedBooking}
                type="booking"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Send Reminder SMS to Technician"
                onPrimaryAction={() => {
                    setIsDrawerOpen(false);
                    showToast(
                        `Automated SMS dispatched to ${selectedBooking?.provider}.`,
                        "success"
                    );
                }}
                secondaryActionLabel="Print Tax Invoice"
                onSecondaryAction={() => {
                    showToast(
                        `Generating GST tax invoice for ${selectedBooking?.id}...`,
                        "info"
                    );
                }}
            />
        </div>
    );
};

export default BookingsPage;
