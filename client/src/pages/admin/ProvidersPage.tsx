import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockProviders } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { ConfirmationModal } from "../../components/admin/ConfirmationModal";

export const ProvidersPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [selectedProvider, setSelectedProvider] = useState<Record<
        string,
        any
    > | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);

    const columns = [
        { key: "id", label: "Provider ID", isMono: true },
        { key: "name", label: "Technician / Artisan" },
        { key: "category", label: "Primary Trade" },
        { key: "location", label: "Base Location" },
        { key: "exp", label: "Experience" },
        { key: "rating", label: "Rating" },
        { key: "kyc", label: "KYC Status" },
        { key: "availability", label: "Live Dispatch" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedProvider(row);
        setIsDrawerOpen(true);
    };

    return (
        <div className="space-y-6">
            {/* Page Title */}
            <div>
                <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                    Service Provider Management
                </h1>
                <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                    Verified technicians, electricians, plumbers, carpenters,
                    and manpower crews
                </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Enrolled Providers"
                    value="380"
                    change="+24 this month"
                    isPositive={true}
                    icon="HardHat"
                    subtext="All trades"
                />
                <StatCard
                    title="Active Online Now"
                    value="142"
                    change="84% dispatch rate"
                    isPositive={true}
                    icon="Radio"
                    subtext="Within 5 km radius"
                />
                <StatCard
                    title="Average Technician Rating"
                    value="4.86★"
                    change="Based on 4,680 reviews"
                    isPositive={true}
                    icon="Star"
                    subtext="High customer CSAT"
                />
                <StatCard
                    title="Total Earnings Disbursed"
                    value="₹21,80,200"
                    change="₹5,737 avg / provider"
                    isPositive={true}
                    icon="BadgeIndianRupee"
                    subtext="Direct to bank accounts"
                />
            </div>

            {/* Table */}
            <DataTable
                title="Enrolled Service Providers Directory"
                subtitle="Operational availability and certified trade classifications"
                columns={columns}
                rows={mockProviders}
                filterKey="category"
                filterOptions={[
                    { value: "Electrician", label: "Electricians" },
                    { value: "Plumber", label: "Plumbers" },
                    { value: "Carpenter", label: "Carpenters" },
                    { value: "AC Technician", label: "AC Technicians" },
                    { value: "Painter", label: "Painters" },
                    { value: "Labour", label: "Labour / Helpers" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast(
                        "Exported service provider roster to CSV.",
                        "info"
                    )
                }
                actionLabel="Inspect Provider"
            />

            {/* Detail Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Provider Technical Dossier"
                subtitle="Verification records, cumulative jobs, and trade permits"
                data={selectedProvider}
                type="provider"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Update Trade Area"
                onPrimaryAction={() => {
                    setIsDrawerOpen(false);
                    showToast(
                        `Trade radius and categories updated for ${selectedProvider?.name}.`,
                        "success"
                    );
                }}
                secondaryActionLabel="Toggle Suspension"
                onSecondaryAction={() => {
                    setIsDrawerOpen(false);
                    setIsStatusModalOpen(true);
                }}
            />

            {/* Modal */}
            <ConfirmationModal
                isOpen={isStatusModalOpen}
                title={`Modify Provider Status: ${selectedProvider?.name}`}
                message="Changing this provider's operational status will immediately impact their live matching and dispatch availability across the district."
                confirmText="Confirm Status Update"
                onConfirm={() => {
                    setIsStatusModalOpen(false);
                    showToast(
                        `Provider status updated for ${selectedProvider?.name}.`,
                        "success"
                    );
                }}
                onClose={() => setIsStatusModalOpen(false)}
            />
        </div>
    );
};

export default ProvidersPage;
