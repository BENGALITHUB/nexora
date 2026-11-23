import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockServiceRequests, mockProviders } from "../../data/mockAdminData";
import { DataTable } from "../../components/admin/DataTable";
import { StatCard } from "../../components/admin/StatCard";
import { DetailDrawer } from "../../components/admin/DetailDrawer";
import { AlertCircle } from "lucide-react";

export const RequestsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [requests, setRequests] = useState(mockServiceRequests);
    const [selectedRequest, setSelectedRequest] = useState<Record<
        string,
        any
    > | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [selectedProviderId, setSelectedProviderId] = useState("");

    const columns = [
        { key: "id", label: "Request ID", isMono: true },
        { key: "customer", label: "Customer" },
        { key: "category", label: "Category" },
        { key: "service", label: "Requested Service" },
        { key: "urgency", label: "Urgency Tier" },
        { key: "location", label: "Location" },
        { key: "date", label: "Requested Time" },
        { key: "matchingStatus", label: "Dispatch Status" },
        { key: "assignedProvider", label: "Assigned Provider" },
    ];

    const handleInspect = (row: Record<string, any>) => {
        setSelectedRequest(row);
        setIsDrawerOpen(true);
    };

    const handleOpenAssign = () => {
        setIsDrawerOpen(false);
        setIsAssignModalOpen(true);
    };

    const handleConfirmAssign = () => {
        if (!selectedRequest || !selectedProviderId) return;
        const provider = mockProviders.find((p) => p.id === selectedProviderId);
        if (!provider) return;

        setRequests((prev) =>
            prev.map((r) =>
                r.id === selectedRequest.id
                    ? {
                          ...r,
                          matchingStatus: "MATCHED",
                          assignedProvider: provider.name,
                      }
                    : r
            )
        );
        setIsAssignModalOpen(false);
        showToast(
            `Assigned ${provider.name} to ${selectedRequest.id}. Dispatch dispatched via SMS & Push.`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                    Live Service Requests
                </h1>
                <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                    Monitor inbound emergency and scheduled service demands
                    across Cooch Behar Sadar &amp; Dinhata
                </p>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Active Inbound"
                    value="8 Live"
                    change="5 emergency requests"
                    isPositive={false}
                    icon="Inbox"
                    subtext="Current dispatch queue"
                />
                <StatCard
                    title="Avg Dispatch Time"
                    value="2.4 mins"
                    change="Within target SLA"
                    isPositive={true}
                    icon="Clock"
                    subtext="Request to acceptance"
                />
                <StatCard
                    title="Auto-Match Ratio"
                    value="92%"
                    change="Algorithmic broadcast"
                    isPositive={true}
                    icon="Radar"
                    subtext="0-5 km proximity"
                />
                <StatCard
                    title="Manual Interventions"
                    value="1"
                    change="Low technician density"
                    isPositive={false}
                    icon="AlertTriangle"
                    subtext="Requires admin override"
                />
            </div>

            {/* Data Table */}
            <DataTable
                title="Live Requests Feed"
                subtitle="Real-time stream of incoming customer requests"
                columns={columns}
                rows={requests}
                filterKey="urgency"
                filterOptions={[
                    { value: "EMERGENCY", label: "Emergency (Urgent)" },
                    { value: "STANDARD", label: "Standard (Today)" },
                    { value: "SCHEDULED", label: "Scheduled (Advance)" },
                ]}
                onInspect={handleInspect}
                onExport={() =>
                    showToast(
                        "Exported service requests to CSV format.",
                        "info"
                    )
                }
                actionLabel="Inspect &amp; Dispatch"
            />

            {/* Request Inspection Drawer */}
            <DetailDrawer
                isOpen={isDrawerOpen}
                title="Service Request Details"
                subtitle="Customer location, urgency level, and provider allocation"
                data={selectedRequest}
                type="request"
                onClose={() => setIsDrawerOpen(false)}
                primaryActionLabel="Manual Dispatch / Reassign"
                onPrimaryAction={handleOpenAssign}
                secondaryActionLabel="Broadcast to 5-10km Radius"
                onSecondaryAction={() => {
                    setIsDrawerOpen(false);
                    showToast(
                        `Expanded dispatch broadcast radius to 10km for ${selectedRequest?.id}.`,
                        "info"
                    );
                }}
            />

            {/* Manual Assignment Modal */}
            {isAssignModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1420]/65 dark:bg-[#0A1420]/80 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden transition-colors">
                        <div className="p-6">
                            <div className="flex items-start gap-4">
                                <div className="p-3 rounded-full bg-[#C6A56B]/15 dark:bg-[#C6A56B]/20 text-[#9E7F46] dark:text-[#E0C797] shrink-0">
                                    <AlertCircle className="w-6 h-6" />
                                </div>
                                <div>
                                    <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        Manual Provider Dispatch:{" "}
                                        {selectedRequest?.id}
                                    </h3>
                                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                        Select a verified technician currently
                                        online in{" "}
                                        {selectedRequest?.location ||
                                            "the area"}
                                        .
                                    </p>
                                </div>
                            </div>

                            <div className="mt-4">
                                <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                    Choose Online Provider:
                                </label>
                                <select
                                    value={selectedProviderId}
                                    onChange={(e) =>
                                        setSelectedProviderId(e.target.value)
                                    }
                                    className="w-full px-3 py-2 text-xs md:text-sm rounded-lg bg-white dark:bg-[#182C43] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] dark:focus:border-[#C6A56B] focus:outline-hidden"
                                >
                                    <option value="">
                                        Select a technician...
                                    </option>
                                    {mockProviders
                                        .filter((p) => p.kyc === "VERIFIED")
                                        .map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.category} •{" "}
                                                {p.availability} • {p.rating})
                                            </option>
                                        ))}
                                </select>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAssignModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                disabled={!selectedProviderId}
                                onClick={handleConfirmAssign}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] disabled:opacity-50 dark:text-[#101F30] transition-colors"
                            >
                                Confirm Dispatch
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RequestsPage;
