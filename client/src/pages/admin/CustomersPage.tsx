import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockCustomers } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { ConfirmationModal } from "../../components/admin/ConfirmationModal";

export const CustomersPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [selectedCustomer, setSelectedCustomer] = useState<Record<
        string,
        any
    > | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);

    const columns = [
        { key: "id", label: "Customer ID", isMono: true },
        { key: "name", label: "Customer Name" },
        { key: "phone", label: "Phone Number" },
        { key: "location", label: "Location Area" },
        { key: "bookings", label: "Bookings" },
        { key: "spent", label: "Total Spent" },
        { key: "status", label: "Account Status" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedCustomer(row);
        setIsDrawerOpen(true);
    };

    const handleToggleSuspend = () => {
        setIsDrawerOpen(false);
        setIsSuspendModalOpen(true);
    };

    const handleConfirmSuspend = () => {
        setIsSuspendModalOpen(false);
        showToast(
            `Account status updated for ${selectedCustomer?.name || "customer"}.`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Page Title */}
            <div>
                <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                    Customer Management
                </h1>
                <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                    View customer profiles, booking volumes, verified contact
                    details, and account standing
                </p>
            </div>

            {/* Customer Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Customers"
                    value="1,842"
                    change="+14% this month"
                    isPositive={true}
                    icon="Users"
                    subtext="Registered users"
                />
                <StatCard
                    title="Active Regulars"
                    value="1,410"
                    change="76% repeat rate"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Booked >= 2 jobs"
                />
                <StatCard
                    title="Total Customer Spend"
                    value="₹24,80,500"
                    change="₹1,346 avg LTV"
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Platform GMV"
                />
                <StatCard
                    title="Suspended / Flagged"
                    value="8"
                    change="Zero active appeals"
                    isPositive={false}
                    icon="ShieldAlert"
                    subtext="Policy violations"
                />
            </div>

            {/* Customer Data Table */}
            <DataTable
                title="Registered Customers Directory"
                subtitle="Live registry of verified consumers in Cooch Behar and Dinhata"
                columns={columns}
                rows={mockCustomers}
                filterKey="status"
                filterOptions={[
                    { value: "ACTIVE", label: "Active Accounts" },
                    { value: "SUSPENDED", label: "Suspended Accounts" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast(
                        "Exported customer records to CSV format.",
                        "info"
                    )
                }
                actionLabel="View Profile"
            />

            {/* Detail Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Customer Profile Dossier"
                subtitle="Complete booking and engagement history"
                data={selectedCustomer}
                type="customer"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Save Profile Notes"
                onPrimaryAction={() => {
                    setIsDrawerOpen(false);
                    showToast(
                        "Customer profile notes updated successfully.",
                        "success"
                    );
                }}
                secondaryActionLabel={
                    selectedCustomer?.status === "SUSPENDED"
                        ? "Reactivate Account"
                        : "Suspend Account"
                }
                onSecondaryAction={handleToggleSuspend}
            />

            {/* Suspend Confirmation Modal */}
            <ConfirmationModal
                isOpen={isSuspendModalOpen}
                title={`Change Account Status: ${selectedCustomer?.name}`}
                message={`Are you sure you want to change the status of ${selectedCustomer?.name}? This will affect their ability to place new on-demand service bookings.`}
                confirmText="Confirm Status Update"
                onConfirm={handleConfirmSuspend}
                onClose={() => setIsSuspendModalOpen(false)}
            />
        </div>
    );
};

export default CustomersPage;
