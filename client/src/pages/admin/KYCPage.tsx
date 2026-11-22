import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockKYCApplications } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { ConfirmationModal } from "../../components/admin/ConfirmationModal";

export const KYCPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [applications, setApplications] = useState(mockKYCApplications);
    const [selectedApp, setSelectedApp] = useState<Record<string, any> | null>(
        null
    );
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<
        "ALL" | "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED"
    >("ALL");

    const filteredApps = applications.filter((app) => {
        if (activeTab === "ALL") return true;
        return app.status === activeTab;
    });

    const columns = [
        { key: "id", label: "Dossier ID", isMono: true },
        { key: "providerName", label: "Provider Name" },
        { key: "category", label: "Trade / Service" },
        { key: "docType", label: "ID Documents" },
        { key: "docNumber", label: "Doc Number", isMono: true },
        { key: "location", label: "Location" },
        { key: "submitted", label: "Submission Date" },
        { key: "status", label: "Verification Status" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedApp(row);
        setIsDrawerOpen(true);
    };

    const handleApprove = () => {
        if (!selectedApp) return;
        setApplications((prev) =>
            prev.map((app) =>
                app.id === selectedApp.id ? { ...app, status: "VERIFIED" } : app
            )
        );
        setIsDrawerOpen(false);
        showToast(
            `KYC Approved for ${selectedApp.providerName}. Provider activated for dispatch.`,
            "success"
        );
    };

    const handleRejectClick = () => {
        setIsDrawerOpen(false);
        setIsRejectModalOpen(true);
    };

    const handleConfirmReject = () => {
        if (!selectedApp) return;
        setApplications((prev) =>
            prev.map((app) =>
                app.id === selectedApp.id ? { ...app, status: "REJECTED" } : app
            )
        );
        setIsRejectModalOpen(false);
        showToast(
            `KYC Rejected for ${selectedApp.providerName}. Rejection SMS sent.`,
            "error"
        );
    };

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div>
                <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                    Provider KYC &amp; Verification Desk
                </h1>
                <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                    Verify Aadhaar cards, government trade wireman licenses, and
                    local identity credentials
                </p>
            </div>

            {/* KPI Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Applications"
                    value="420"
                    change="+18 this week"
                    isPositive={true}
                    icon="ShieldCheck"
                    subtext="All-time onboarding"
                />
                <StatCard
                    title="Pending Review"
                    value="14"
                    change="5 high priority"
                    isPositive={false}
                    icon="ShieldAlert"
                    subtext="Awaiting verification"
                />
                <StatCard
                    title="Active Verified Pool"
                    value="380"
                    change="94.2% approval rate"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Dispatched in field"
                />
                <StatCard
                    title="Rejected / Resubmit"
                    value="26"
                    change="Mainly blurry photos"
                    isPositive={false}
                    icon="X"
                    subtext="Awaiting re-upload"
                />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#E9E5DD] dark:border-[#1E344F]">
                {(
                    [
                        "ALL",
                        "PENDING",
                        "UNDER_REVIEW",
                        "VERIFIED",
                        "REJECTED",
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 rounded-lg text-xs md:text-sm font-medium transition-all shrink-0 ${
                            activeTab === tab
                                ? "bg-[#101F30] dark:bg-[#C6A56B] text-white dark:text-[#101F30] shadow-xs font-semibold"
                                : "text-[#576561] dark:text-[#B3C1BD] hover:text-[#101F30] dark:hover:text-[#F8F6F1] hover:bg-white dark:hover:bg-[#182C43]"
                        }`}
                    >
                        {tab.replace("_", " ")}
                        <span className="ml-2 text-xs opacity-75">
                            (
                            {tab === "ALL"
                                ? applications.length
                                : applications.filter((a) => a.status === tab)
                                      .length}
                            )
                        </span>
                    </button>
                ))}
            </div>

            {/* Data Table */}
            <DataTable
                title="KYC Application Ledger"
                subtitle="Chronological queue of service provider credentials submitted for manual review"
                columns={columns}
                rows={filteredApps}
                onInspect={handleInspect}
                onExport={() =>
                    showToast("Exported KYC compliance ledger to CSV.", "info")
                }
                actionLabel="Review Dossier"
            />

            {/* Verification Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Provider Identity Dossier"
                subtitle="Aadhaar ID and Government Trade License Verification"
                data={selectedApp}
                type="kyc"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Approve &amp; Activate Provider"
                onPrimaryAction={handleApprove}
                secondaryActionLabel="Reject Application"
                onSecondaryAction={handleRejectClick}
            />

            {/* Reject Modal */}
            <ConfirmationModal
                isOpen={isRejectModalOpen}
                title={`Reject KYC Application: ${selectedApp?.providerName}`}
                message="Are you sure you want to reject this application? The provider will receive an SMS notification to re-upload clear government ID credentials."
                confirmText="Confirm Rejection"
                confirmType="danger"
                onConfirm={handleConfirmReject}
                onClose={() => setIsRejectModalOpen(false)}
            />
        </div>
    );
};

export default KYCPage;
