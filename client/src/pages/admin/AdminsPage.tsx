import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockAdminUsers } from "../../data/mockAdminData";
import { StatCard } from "../../components/admin/StatCard";
import { DataTable } from "../../components/admin/DataTable";
import { UserCheck, Plus } from "lucide-react";

export const AdminsPage: React.FC = () => {
    const { showToast } = useOutletContext<{
        showToast: (msg: string, type?: "success" | "error" | "info") => void;
    }>();

    const [admins, setAdmins] = useState(mockAdminUsers);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [newAdminName, setNewAdminName] = useState("");
    const [newAdminEmail, setNewAdminEmail] = useState("");
    const [newAdminRole, setNewAdminRole] = useState("OPERATIONS_ADMIN");

    const handleAddAdmin = () => {
        if (!newAdminName.trim() || !newAdminEmail.trim()) {
            showToast(
                "Please enter admin name and company email address.",
                "error"
            );
            return;
        }

        const newAdmin = {
            id: `ADM-0${admins.length + 1}`,
            name: newAdminName,
            email: newAdminEmail,
            role: newAdminRole,
            status: "ACTIVE",
            lastLogin: "Never",
            permissions: "Role-based operational clearance",
        };

        setAdmins((prev) => [...prev, newAdmin]);
        setIsAddModalOpen(false);
        setNewAdminName("");
        setNewAdminEmail("");
        showToast(
            `Admin profile for ${newAdminName} created successfully!`,
            "success"
        );
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold font-headline text-[#101F30] dark:text-[#F8F6F1]">
                        Administrative Users &amp; RBAC Roles
                    </h1>
                    <p className="text-xs md:text-sm text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Role-Based Access Control matrix, verification
                        credentials, and staff account security
                    </p>
                </div>

                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] text-xs md:text-sm font-semibold shadow-xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Admin User</span>
                </button>
            </div>

            {/* KPI Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                    title="Total Administrators"
                    value="5 Active"
                    change="All MFA enrolled"
                    isPositive={true}
                    icon="UserCheck"
                    subtext="Headquarters staff"
                />
                <StatCard
                    title="Super Admins"
                    value="1 Executive"
                    change="Full platform override"
                    isPositive={true}
                    icon="ShieldCheck"
                    subtext="Sanjib Sen"
                />
                <StatCard
                    title="Active Sessions"
                    value="4 Online"
                    change="Logged in from HQ"
                    isPositive={true}
                    icon="Lock"
                    subtext="Current desk operations"
                />
                <StatCard
                    title="Permission Auditing"
                    value="100%"
                    change="Zero policy drift"
                    isPositive={true}
                    icon="CheckCircle2"
                    subtext="Immutable audit trail"
                />
            </div>

            {/* Admin Users Directory */}
            <DataTable
                title="Registered Management Staff"
                subtitle="Personnel authorized to manage local dispatch, approvals, payments, and disputes"
                columns={[
                    { key: "id", label: "Staff ID", isMono: true },
                    { key: "name", label: "Staff Member" },
                    { key: "email", label: "Company Email" },
                    { key: "role", label: "System Role" },
                    { key: "permissions", label: "Permissions Scope" },
                    { key: "lastLogin", label: "Last Sign-in", isMono: true },
                    { key: "status", label: "Status" },
                ]}
                rows={admins}
                onExport={() =>
                    showToast(
                        "Exported the administrative user directory.",
                        "info"
                    )
                }
            />

            <div className="hidden p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-4">
                <div className="border-b border-[#E9E5DD] dark:border-[#1E344F] pb-3">
                    <h2 className="font-headline font-bold text-base text-[#101F30] dark:text-[#F8F6F1]">
                        Registered Management Staff
                    </h2>
                    <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-0.5">
                        Personnel authorized to manage local dispatch,
                        approvals, payments, and disputes
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5]/80 dark:bg-[#0A1420]/80 text-[#576561] dark:text-[#B3C1BD]">
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Staff ID
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Staff Member
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    System Role
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Permissions Scope
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Last Sign-in
                                </th>
                                <th className="py-3 px-3 font-semibold uppercase text-[10px]">
                                    Status
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E9E5DD] dark:divide-[#1E344F]">
                            {admins.map((admin) => (
                                <tr
                                    key={admin.id}
                                    className="hover:bg-[#FAF8F5]/60 dark:hover:bg-[#182C43]/40 transition-colors"
                                >
                                    <td className="py-3 px-3 font-mono font-bold text-[#83918D] dark:text-[#697B76]">
                                        {admin.id}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="font-bold text-[#101F30] dark:text-[#F8F6F1] block">
                                            {admin.name}
                                        </span>
                                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD]">
                                            {admin.email}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3">
                                        <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                admin.role === "SUPER_ADMIN"
                                                    ? "bg-[#101F30] text-white dark:bg-[#C6A56B] dark:text-[#101F30]"
                                                    : admin.role ===
                                                        "OPERATIONS_ADMIN"
                                                      ? "bg-[#DBEAFE] text-[#2563EB] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]"
                                                      : admin.role ===
                                                          "FINANCE_ADMIN"
                                                        ? "bg-[#DCFCE7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]"
                                                        : "bg-[#C6A56B]/15 text-[#9E7F46] dark:text-[#E0C797]"
                                            }`}
                                        >
                                            {admin.role.replace("_", " ")}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 text-[#576561] dark:text-[#B3C1BD] max-w-xs truncate">
                                        {admin.permissions}
                                    </td>
                                    <td className="py-3 px-3 font-mono text-[11px] text-[#101F30] dark:text-[#F8F6F1]">
                                        {admin.lastLogin}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#DCFCE7] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]">
                                            {admin.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Role Matrix Reference Card */}
            <div className="p-5 rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] shadow-xs space-y-3">
                <h3 className="font-headline font-bold text-xs md:text-sm text-[#101F30] dark:text-[#F8F6F1] uppercase tracking-wide">
                    Role-Based Access Control (RBAC) Governance Matrix
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1 text-xs">
                    <div className="p-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420]">
                        <span className="font-bold text-[#C6A56B] block">
                            SUPER_ADMIN
                        </span>
                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD] mt-1 block">
                            Platform configuration, financial approvals, team
                            onboarding
                        </span>
                    </div>
                    <div className="p-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420]">
                        <span className="font-bold text-[#2563EB] dark:text-[#60A5FA] block">
                            OPERATIONS_ADMIN
                        </span>
                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD] mt-1 block">
                            Live request dispatch, proximity matching, bulk
                            manpower
                        </span>
                    </div>
                    <div className="p-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420]">
                        <span className="font-bold text-[#D97706] dark:text-[#FBBF24] block">
                            VERIFICATION_ADMIN
                        </span>
                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD] mt-1 block">
                            Aadhaar card and trade license document approvals
                        </span>
                    </div>
                    <div className="p-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420]">
                        <span className="font-bold text-[#16A34A] dark:text-[#4ADE80] block">
                            FINANCE_ADMIN
                        </span>
                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD] mt-1 block">
                            Bank IMPS disbursements, commission ledger,
                            reconciliation
                        </span>
                    </div>
                    <div className="p-3 rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420]">
                        <span className="font-bold text-[#83918D] dark:text-[#697B76] block">
                            SUPPORT_ADMIN
                        </span>
                        <span className="text-[11px] text-[#576561] dark:text-[#B3C1BD] mt-1 block">
                            Complaint mediation, customer disputes, UPI refund
                            processing
                        </span>
                    </div>
                </div>
            </div>

            {/* Add Admin Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#101F30]/60 dark:bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-xl max-w-md w-full overflow-hidden">
                        <div className="p-6">
                            <h3 className="font-headline text-base font-bold text-[#101F30] dark:text-[#F8F6F1] flex items-center gap-2">
                                <UserCheck className="w-5 h-5 text-[#C6A56B]" />
                                Enroll Administrative Staff Member
                            </h3>
                            <p className="text-xs text-[#576561] dark:text-[#B3C1BD] mt-1">
                                Grant operational clearance to a verified NEXORA
                                team member
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Staff Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Rahul Sen"
                                        value={newAdminName}
                                        onChange={(e) =>
                                            setNewAdminName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Internal Email Address (@nexora.in) *
                                    </label>
                                    <input
                                        type="email"
                                        placeholder="e.g. rahul.ops@nexora.in"
                                        value={newAdminEmail}
                                        onChange={(e) =>
                                            setNewAdminEmail(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] mb-1">
                                        Assigned RBAC Role *
                                    </label>
                                    <select
                                        value={newAdminRole}
                                        onChange={(e) =>
                                            setNewAdminRole(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-lg border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] focus:border-[#C6A56B] focus:outline-hidden"
                                    >
                                        <option
                                            className="bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1]"
                                            value="OPERATIONS_ADMIN"
                                        >
                                            Operations Admin (Dispatch &amp;
                                            Matching)
                                        </option>
                                        <option
                                            className="bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1]"
                                            value="VERIFICATION_ADMIN"
                                        >
                                            Verification Admin (KYC &amp; ID
                                            Documents)
                                        </option>
                                        <option
                                            className="bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1]"
                                            value="FINANCE_ADMIN"
                                        >
                                            Finance Admin (Payouts &amp;
                                            Settlements)
                                        </option>
                                        <option
                                            className="bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1]"
                                            value="SUPPORT_ADMIN"
                                        >
                                            Support Admin (Complaints &amp;
                                            Disputes)
                                        </option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#0A1420] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#E9E5DD] dark:border-[#1E344F] text-[#576561] dark:text-[#B3C1BD] hover:bg-[#E9E5DD] dark:hover:bg-[#182C43] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddAdmin}
                                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#101F30] hover:bg-[#182C43] text-white dark:bg-[#C6A56B] dark:hover:bg-[#E0C797] dark:text-[#101F30] transition-colors"
                            >
                                Enroll Staff Member
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminsPage;
