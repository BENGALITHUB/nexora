import React, { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AdminSidebar } from "../components/admin/AdminSidebar";
import { AdminHeader } from "../components/admin/AdminHeader";
import { AdminFooter } from "../components/admin/AdminFooter";
import { Toast, type ToastMessage } from "../components/admin/Toast";
import { ConfirmationModal } from "../components/admin/ConfirmationModal";
import { ADMIN_NAVIGATION } from "../data/mockAdminData";
import {
    adminLogout,
    refreshAdminSession,
} from "../features/admin/adminAuthApi";
import { ADMIN_ACTIVITY_EVENT } from "../features/admin/adminApiClient";
import { useAdmin } from "../context/AdminContext";

const ADMIN_IDLE_TIMEOUT_MS = 30 * 60_000; // 30 minutes
const ADMIN_IDLE_WARNING_MS = 25 * 60_000; // Warn 5 minutes before timeout

export const AdminLayout: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { admin } = useAdmin();

    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [toasts, setToasts] = useState<ToastMessage[]>([]);
    const [isQuickActionModalOpen, setIsQuickActionModalOpen] = useState(false);
    const [isIdleWarningOpen, setIsIdleWarningOpen] = useState(false);
    const [idleSecondsLeft, setIdleSecondsLeft] = useState(300);
    const [isExtendingSession, setIsExtendingSession] = useState(false);
    const lastActivityRef = useRef<number>(Date.now());
    const idleWarningOpenRef = useRef<boolean>(false);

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

    const handleSignOut = useCallback(async () => {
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
    }, [navigate, showToast]);

    useEffect(() => {
        idleWarningOpenRef.current = isIdleWarningOpen;
    }, [isIdleWarningOpen]);

    useEffect(() => {
        const recordActivity = () => {
            // Once the warning modal is open, require explicit "Stay Signed In" click
            if (idleWarningOpenRef.current) return;
            lastActivityRef.current = Date.now();
        };

        const events: Array<keyof WindowEventMap> = [
            "mousedown",
            "keydown",
            "scroll",
            "touchstart",
        ];
        events.forEach((evt) =>
            window.addEventListener(evt, recordActivity, { passive: true })
        );
        window.addEventListener(ADMIN_ACTIVITY_EVENT, recordActivity);

        const intervalId = window.setInterval(() => {
            const elapsed = Date.now() - lastActivityRef.current;
            if (elapsed >= ADMIN_IDLE_TIMEOUT_MS) {
                window.clearInterval(intervalId);
                setIsIdleWarningOpen(false);
                void handleSignOut();
                return;
            }
            if (elapsed >= ADMIN_IDLE_WARNING_MS) {
                const remainingSec = Math.max(
                    0,
                    Math.ceil((ADMIN_IDLE_TIMEOUT_MS - elapsed) / 1000)
                );
                setIdleSecondsLeft(remainingSec);
                setIsIdleWarningOpen(true);
            }
        }, 1000);

        return () => {
            window.clearInterval(intervalId);
            events.forEach((evt) =>
                window.removeEventListener(evt, recordActivity)
            );
            window.removeEventListener(ADMIN_ACTIVITY_EVENT, recordActivity);
        };
    }, [handleSignOut]);

    const handleStaySignedIn = async () => {
        setIsExtendingSession(true);
        try {
            await refreshAdminSession();
            lastActivityRef.current = Date.now();
            setIsIdleWarningOpen(false);
            showToast("Administrative session extended.", "success");
        } catch {
            setIsIdleWarningOpen(false);
            navigate("/admin/login", { replace: true });
        } finally {
            setIsExtendingSession(false);
        }
    };

    const handleSearch = (query: string) => {
        showToast(`Searching local marketplace ledger for: "${query}"`, "info");
    };

    const handleQuickActionConfirm = () => {
        setIsQuickActionModalOpen(false);
        showToast("New marketplace operational entry registered.", "success");
    };

    return (
        <div className="flex min-h-screen bg-[#FAF8F4] dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] font-['Inter','Manrope',system-ui,sans-serif] antialiased selection:bg-[#B89A56] selection:text-white dark:selection:bg-[#D4AF37] dark:selection:text-[#0B111A] transition-colors duration-200">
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
            <div className="relative flex-1 flex flex-col min-w-0 min-h-screen">
                <div
                    aria-hidden="true"
                    className="dark:hidden pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-75"
                    style={{ backgroundImage: "url('/images/dashboard-bg-silk.jpg')" }}
                />
                <div
                    aria-hidden="true"
                    className="hidden dark:block pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-75"
                    style={{ backgroundImage: "url('/images/dashboard-bg-silk-dark.jpg')" }}
                />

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
                <main className="relative z-10 flex-1 p-2.5 md:p-3 lg:p-4 w-full space-y-5">
                    <Outlet context={outletContext} />
                </main>

                {/* Footer */}
                <div className="relative z-[1]">
                    <AdminFooter />
                </div>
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

            {/* Inactivity Session Expiry Warning Modal */}
            <ConfirmationModal
                isOpen={isIdleWarningOpen}
                title="Administrative Session Expiring Soon"
                message={`Due to inactivity, your administrative session will automatically sign out in ${Math.floor(idleSecondsLeft / 60)}:${String(idleSecondsLeft % 60).padStart(2, "0")}. Choose "Stay Signed In" to continue working.`}
                confirmText={isExtendingSession ? "Extending..." : "Stay Signed In"}
                cancelText="Sign Out"
                confirmType="primary"
                confirmDisabled={isExtendingSession}
                onConfirm={handleStaySignedIn}
                onClose={handleSignOut}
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
