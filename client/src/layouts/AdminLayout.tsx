import React, { useState, useCallback, useMemo } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AdminSidebar } from "../components/admin/AdminSidebar";
import { AdminHeader } from "../components/admin/AdminHeader";
import { AdminFooter } from "../components/admin/AdminFooter";
import { Toast, type ToastMessage } from "../components/admin/Toast";
import { ConfirmationModal } from "../components/admin/ConfirmationModal";
import { ADMIN_NAVIGATION } from "../data/mockAdminData";
import { adminLogout } from "../features/admin/adminAuthApi";
import { useAdmin } from "../context/AdminContext";

export const AdminLayout: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { admin } = useAdmin();

    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [isQuickActionModalOpen, setIsQuickActionModalOpen] = useState(false);

    // Find active navigation item and section
    let currentTitle = "Overview";
    let currentSection = "Main";

    for (const sec of ADMIN_NAVIGATION) {
        const found = sec.items.find((item) =>
            location.pathname.startsWith(item.path)
        );
        if (found) {
            currentTitle = found.name;
            currentSection = sec.title;
            break;
        }
    }

    const showToast = useCallback(
        (message: string, type: "success" | "error" | "info" = "success") => {
            const id = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            setToasts((prev) => {
                if (prev.some((t) => t.message === message)) {
                    return prev;
                }
                return [...prev, { id, message, type }];
            });
            setTimeout(() => {
                setToasts((prev) => prev.filter((t) => t.id !== id));
            }, 4000);
        },
        []
    );

    const outletContext = useMemo(() => ({ showToast }), [showToast]);

    const handleSignOut = async () => {
        try {
            await adminLogout();
        } catch {
            // Ignore potential network failure during logout
        }
        showToast(
            "Signed out from NEXORA administrative console session.",
            "info"
        );
        navigate("/admin/login", { replace: true });
    };

    const handleSearch = (query: string) => {
        showToast(`Searching local marketplace ledger for: "${query}"`, "info");
    };

    const handleQuickActionConfirm = () => {
        setIsQuickActionModalOpen(false);
        showToast("New marketplace operational entry registered.", "success");
    };

    return (
        <div className="flex min-h-screen bg-[#F8F6F1] dark:bg-[#0A1420] text-[#101F30] dark:text-[#F8F6F1] font-body antialiased selection:bg-[#C6A56B] selection:text-[#101F30] dark:selection:bg-[#C6A56B] dark:selection:text-[#101F30] transition-colors duration-200">
            {/* Collapsible / Responsive Sidebar */}
            <AdminSidebar
                isCollapsed={isCollapsed}
                isMobileOpen={isMobileOpen}
                onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
                onCloseMobile={() => setIsMobileOpen(false)}
                onSignOut={handleSignOut}
                admin={admin}
            />

            {/* Main Workspace Content Column */}
            <div className="flex-1 flex flex-col min-w-0 min-h-screen">
                {/* Top Navbar */}
                <AdminHeader
                    currentModuleTitle={currentTitle}
                    currentSectionTitle={currentSection}
                    onOpenMobileSidebar={() => setIsMobileOpen(true)}
                    onOpenQuickAction={() => setIsQuickActionModalOpen(true)}
                    onSearch={handleSearch}
                    onSignOut={handleSignOut}
                />

                {/* Dynamic Outlet Body */}
                <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
                    <Outlet context={outletContext} />
                </main>

                {/* Footer */}
                <AdminFooter />
            </div>

            {/* Global Quick Action Modal */}
            <ConfirmationModal
                isOpen={isQuickActionModalOpen}
                title="Create New Marketplace Operational Entry"
                message="This interface registers a manual on-demand service dispatch or emergency manpower crew. Proceed to load entry form?"
                confirmText="Open Dispatch Form"
                confirmType="primary"
                onConfirm={handleQuickActionConfirm}
                onClose={() => setIsQuickActionModalOpen(false)}
            />

            {/* Global Toast Notifications */}
            <Toast
                toasts={toasts}
                onDismiss={(id) =>
                    setToasts((prev) => prev.filter((t) => t.id !== id))
                }
            />
        </div>
    );
};

export default AdminLayout;
