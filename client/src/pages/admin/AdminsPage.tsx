import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AdminHeaderBanner } from "../../components/admin/AdminHeaderBanner";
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
            <AdminHeaderBanner>
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Administrative Users &amp; RBAC Roles
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Role-Based Access Control matrix, verification
                        credentials, and staff account security
                    </p>
                </div>

                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] text-xs md:text-sm font-semibold shadow-2xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>Add Admin User</span>
                </button>
            </AdminHeaderBanner>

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

            <div className="hidden p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-4">
                <div className="border-b border-[#EAE6DC] dark:border-[#1E293B] pb-3">
                    <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                        Registered Management Staff
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Personnel authorized to manage local dispatch,
                        approvals, payments, and disputes
                    </p>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#6B675E] dark:text-[#94A3B8]">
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
                        <tbody className="divide-y divide-[#EAE6DC] dark:divide-[#1E293B]">
                            {admins.map((admin) => (
                                <tr
                                    key={admin.id}
                                    className="hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]/40 transition-colors"
                                >
                                    <td className="py-3 px-3 font-mono font-bold tabular-nums text-[#8C877E] dark:text-[#94A3B8]">
                                        {admin.id}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] block">
                                            {admin.name}
                                        </span>
                                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]">
                                            {admin.email}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3">
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                admin.role === "SUPER_ADMIN"
                                                    ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A]"
                                                    : admin.role ===
                                                        "OPERATIONS_ADMIN"
                                                      ? "bg-[#DBEAFE] text-[#2563EB] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]"
                                                      : admin.role ===
                                                          "FINANCE_ADMIN"
                                                        ? "bg-[#E6F4EC] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]"
                                                        : "bg-[#FAF1DA] text-[#9E7F46] dark:bg-[#D4AF37]/20 dark:text-[#E2B94B]"
                                            }`}
                                        >
                                            {admin.role.replace("_", " ")}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 text-[#6B675E] dark:text-[#94A3B8] max-w-xs truncate">
                                        {admin.permissions}
                                    </td>
                                    <td className="py-3 px-3 font-mono tabular-nums text-[11px] text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {admin.lastLogin}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F4EC] text-[#16A34A] dark:bg-[#16A34A]/20 dark:text-[#4ADE80]">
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
            <div className="p-5 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-3">
                <h3 className="font-bold tracking-tight text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC] uppercase">
                    Role-Based Access Control (RBAC) Governance Matrix
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1 text-xs">
                    <div className="p-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]">
                        <span className="font-bold text-[#9E7F46] dark:text-[#E2B94B] block">
                            SUPER_ADMIN
                        </span>
                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                            Platform configuration, financial approvals, team
                            onboarding
                        </span>
                    </div>
                    <div className="p-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]">
                        <span className="font-bold text-[#2563EB] dark:text-[#60A5FA] block">
                            OPERATIONS_ADMIN
                        </span>
                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                            Live request dispatch, proximity matching, bulk
                            manpower
                        </span>
                    </div>
                    <div className="p-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]">
                        <span className="font-bold text-[#D97706] dark:text-[#FBBF24] block">
                            VERIFICATION_ADMIN
                        </span>
                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                            Aadhaar card and trade license document approvals
                        </span>
                    </div>
                    <div className="p-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]">
                        <span className="font-bold text-[#16A34A] dark:text-[#4ADE80] block">
                            FINANCE_ADMIN
                        </span>
                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                            Bank IMPS disbursements, commission ledger,
                            reconciliation
                        </span>
                    </div>
                    <div className="p-3 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A]">
                        <span className="font-bold text-[#8C877E] dark:text-[#94A3B8] block">
                            SUPPORT_ADMIN
                        </span>
                        <span className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] mt-1 block">
                            Complaint mediation, customer disputes, UPI refund
                            processing
                        </span>
                    </div>
                </div>
            </div>

            {/* Add Admin Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1B18]/55 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-xl max-w-md w-full overflow-hidden">
                        <div className="p-6">
                            <h3 className="text-base font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                                <UserCheck className="w-5 h-5 text-[#B69348]" />
                                Enroll Administrative Staff Member
                            </h3>
                            <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-1">
                                Grant operational clearance to a verified NEXORA
                                team member
                            </p>

                            <div className="mt-4 space-y-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Staff Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="e.g. Rahul Sen"
                                        value={newAdminName}
                                        onChange={(e) =>
                                            setNewAdminName(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Internal Email Address (@nexora.in) *
                                    </label>
                                    <input
                                        type="email"
                                        placeholder="e.g. rahul.ops@nexora.in"
                                        value={newAdminEmail}
                                        onChange={(e) =>
                                            setNewAdminEmail(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1C1B18] dark:text-[#F8FAFC] mb-1">
                                        Assigned RBAC Role *
                                    </label>
                                    <select
                                        value={newAdminRole}
                                        onChange={(e) =>
                                            setNewAdminRole(e.target.value)
                                        }
                                        className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] focus:border-[#C6A56B] focus:outline-hidden"
                                    >
                                        <option
                                            className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            value="OPERATIONS_ADMIN"
                                        >
                                            Operations Admin (Dispatch &amp;
                                            Matching)
                                        </option>
                                        <option
                                            className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            value="VERIFICATION_ADMIN"
                                        >
                                            Verification Admin (KYC &amp; ID
                                            Documents)
                                        </option>
                                        <option
                                            className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            value="FINANCE_ADMIN"
                                        >
                                            Finance Admin (Payouts &amp;
                                            Settlements)
                                        </option>
                                        <option
                                            className="bg-white dark:bg-[#131B29] text-[#1C1B18] dark:text-[#F8FAFC]"
                                            value="SUPPORT_ADMIN"
                                        >
                                            Support Admin (Complaints &amp;
                                            Disputes)
                                        </option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] flex items-center justify-end gap-3">
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold border border-[#EAE6DC] dark:border-[#1E293B] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A] transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddAdmin}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] transition-colors"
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
