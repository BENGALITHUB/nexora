import { Routes, Route, Navigate } from "react-router-dom";
import { customerRoutes } from "./customer.routes";
import { authRoutes } from "./auth.routes";
import { providerRoutes } from "./provider.routes";
import { adminRoutes } from "./admin.routes";

export { customerRoutes } from "./customer.routes";
export { authRoutes } from "./auth.routes";
export { providerRoutes } from "./provider.routes";
export { adminRoutes } from "./admin.routes";
export { AdminProtectedRoute } from "./ProtectedRoute";

/**
 * Central routing entrypoint for the NEXORA application.
 * Aggregates all Customer, Provider, Admin, and Authentication routes.
 */
export function AppRoutes() {
    return (
        <Routes>
            {/* Customer Public & Portal Workspace Routes */}
            {customerRoutes}

            {/* Authentication and Account Redirection Routes */}
            {authRoutes}

            {/* Provider Portal Workspace Routes */}
            {providerRoutes}

            {/* Admin Portal Workspace Routes (Protected) */}
            {adminRoutes}

            {/* Global Fallback Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default AppRoutes;
