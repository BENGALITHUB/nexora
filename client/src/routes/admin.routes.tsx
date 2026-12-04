import { lazy } from "react";
import { Route, Navigate } from "react-router-dom";
import { AdminLayout } from "../layouts/AdminLayout";
import { AdminProtectedRoute } from "./ProtectedRoute";

// Admin Pages
import { AdminsPage } from "../pages/admin/AdminsPage";
import { AuditPage } from "../pages/admin/AuditPage";
import { BookingsPage } from "../pages/admin/BookingsPage";
import { CategoriesPage } from "../pages/admin/CategoriesPage";
import { ComplaintsPage } from "../pages/admin/ComplaintsPage";
import { CustomersPage } from "../pages/admin/CustomersPage";
import { KYCPage } from "../pages/admin/KYCPage";
import { LocationsPage } from "../pages/admin/LocationsPage";
import { ManpowerPage } from "../pages/admin/ManpowerPage";
import { MatchingPage } from "../pages/admin/MatchingPage";
import { NotificationsPage } from "../pages/admin/NotificationsPage";
import { OverviewPage } from "../pages/admin/OverviewPage";
import { PaymentsPage } from "../pages/admin/PaymentsPage";
import { ProvidersPage } from "../pages/admin/ProvidersPage";
import { ProofPage } from "../pages/admin/ProofPage";
import { ReportsPage } from "../pages/admin/ReportsPage";
import { RequestsPage } from "../pages/admin/RequestsPage";
import { ReviewsPage } from "../pages/admin/ReviewsPage";
import { SettingsPage } from "../pages/admin/SettingsPage";
import { SettlementsPage } from "../pages/admin/SettlementsPage";
import { AdminProfilePage } from "../pages/admin/AdminProfilePage";
import { PlatformPreferencesPage } from "../pages/admin/PlatformPreferencesPage";
import { LegalPoliciesPage } from "../pages/admin/LegalPoliciesPage";
import { HelpManualPage } from "../pages/admin/HelpManualPage";
import { OngoingEnquiriesPage } from "../pages/admin/OngoingEnquiriesPage";
import { OngoingEngagementsPage } from "../pages/admin/OngoingEngagementsPage";

// Lazy-loaded Admin Login Page
const AdminLoginPage = lazy(() =>
    import("../pages/admin/AdminLoginPage").then((module) => ({
        default: module.AdminLoginPage,
    }))
);

export const adminRoutes = (
    <>
        {/* Admin Login Route */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* Admin Portal Workspace (Protected) */}
        <Route
            path="/admin"
            element={
                <AdminProtectedRoute>
                    <AdminLayout />
                </AdminProtectedRoute>
            }
        >
            <Route
                index
                element={<Navigate to="/admin/overview" replace />}
            />
            <Route path="overview" element={<OverviewPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="providers" element={<ProvidersPage />} />
            <Route path="kyc" element={<KYCPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="matching" element={<MatchingPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="manpower" element={<ManpowerPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route
                path="settlements"
                element={<SettlementsPage />}
            />
            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="ongoing-enquiries" element={<OngoingEnquiriesPage />} />
            <Route path="ongoing-engagements" element={<OngoingEngagementsPage />} />
            <Route path="complaints" element={<ComplaintsPage />} />
            <Route path="proof" element={<ProofPage />} />
            <Route
                path="notifications"
                element={<NotificationsPage />}
            />
            <Route path="locations" element={<LocationsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="profile" element={<AdminProfilePage />} />
            <Route path="preferences" element={<PlatformPreferencesPage />} />
            <Route
                path="terms-conditions"
                element={<LegalPoliciesPage policyType="terms" />}
            />
            <Route
                path="privacy-policy"
                element={<LegalPoliciesPage policyType="privacy" />}
            />
            <Route path="manual" element={<HelpManualPage />} />
            <Route path="help" element={<HelpManualPage />} />
            <Route path="admins" element={<AdminsPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route
                path="*"
                element={<Navigate to="/admin/overview" replace />}
            />
        </Route>
    </>
);
