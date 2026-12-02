import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { LoaderCircle } from "lucide-react";
import { getAdminMe, type AdminUser } from "../features/admin/adminAuthApi";
import { ADMIN_SESSION_EXPIRED_EVENT } from "../features/admin/adminApiClient";
import { AdminProvider } from "../context/AdminContext";

export interface AdminProtectedRouteProps {
    children?: ReactNode;
}

/**
 * Route protection guard for the Admin Portal.
 * Verifies session credentials against /admin/auth/me and restricts access to active admin users.
 */
export function AdminProtectedRoute({ children }: AdminProtectedRouteProps) {
    const location = useLocation();
    const [state, setState] = useState<{
        isLoading: boolean;
        isAuthenticated: boolean;
        admin: AdminUser | null;
    }>({
        isLoading: true,
        isAuthenticated: false,
        admin: null,
    });

    useEffect(() => {
        let isMounted = true;

        async function verify() {
            try {
                const response = await getAdminMe();
                if (isMounted) {
                    if (response.user && response.user.role === "admin") {
                        setState({
                            isLoading: false,
                            isAuthenticated: true,
                            admin: response.user,
                        });
                    } else {
                        setState({
                            isLoading: false,
                            isAuthenticated: false,
                            admin: null,
                        });
                    }
                }
            } catch {
                if (isMounted) {
                    setState({
                        isLoading: false,
                        isAuthenticated: false,
                        admin: null,
                    });
                }
            }
        }

        verify();

        return () => {
            isMounted = false;
        };
    }, [location.pathname]);

    useEffect(() => {
        const handleSessionExpired = () => {
            setState({
                isLoading: false,
                isAuthenticated: false,
                admin: null,
            });
        };
        window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleSessionExpired);
        return () => {
            window.removeEventListener(
                ADMIN_SESSION_EXPIRED_EVENT,
                handleSessionExpired
            );
        };
    }, []);

    if (state.isLoading) {
        return (
            <div
                className="grid min-h-screen place-items-center bg-[#0A1420] px-5 text-center font-['Manrope',system-ui,sans-serif]"
                role="status"
            >
                <div className="flex flex-col items-center gap-3">
                    <LoaderCircle className="size-8 text-[#C6A56B] animate-spin" />
                    <span className="text-sm font-semibold tracking-wide text-[#B3C1BD]">
                        Verifying administrative credentials…
                    </span>
                </div>
            </div>
        );
    }

    if (!state.isAuthenticated) {
        return <Navigate to="/admin/login" state={{ from: location }} replace />;
    }

    return (
        <AdminProvider initialAdmin={state.admin as any}>
            {children ? <>{children}</> : <Outlet context={{ admin: state.admin }} />}
        </AdminProvider>
    );
}

export default AdminProtectedRoute;
