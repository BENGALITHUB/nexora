import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import { LandingPage } from "./pages/customer/LandingPage";
import { AdminLayout } from "./layouts/AdminLayout";
import { ProviderLayout } from "./layouts/ProviderLayout";
import { CustomerLayout } from "./layouts/CustomerLayout";

// Customer Pages
import {
    CustomerOverviewPage,
    ExploreServicesPage,
    FindProfessionalsPage,
    ServiceRequestsPage,
    CustomerBookingsPage,
    ManpowerRequirementsPage,
    CustomerMessagesPage,
    CustomerNotificationsPage,
    CustomerPaymentsPage,
    CustomerReviewsPage,
    CustomerProfilePage,
    SavedAddressesPage,
    CustomerSupportPage,
    CustomerSettingsPage,
} from "./pages/customer";

// Provider Pages
import {
    ProviderOverviewPage,
    IncomingRequestsPage,
    MyBookingsPage,
    AvailabilityPage,
    MySchedulePage,
    MyProfilePage,
    ServicesSkillsPage,
    ServiceAreaPage,
    KycVerificationPage,
    EarningsPage,
    SettlementsPage as ProviderSettlementsPage,
    ReviewsRatingsPage,
    NotificationsPage as ProviderNotificationsPage,
    HelpSupportPage,
} from "./pages/provider";

// Lazy-loaded Auth Pages (Incoming Changes)
const RegistrationPage = lazy(() =>
    import("./pages/auth/RegistrationPage").then((module) => ({
        default: module.RegistrationPage,
    }))
);

const LoginPage = lazy(() =>
    import("./pages/auth/LoginPage").then((module) => ({
        default: module.LoginPage,
    }))
);

const AccountDestinationPage = lazy(() =>
    import("./pages/auth/AccountDestinationPage").then((module) => ({
        default: module.AccountDestinationPage,
    }))
);

// Admin Pages
import { OverviewPage } from "./pages/admin/OverviewPage";
import { CustomersPage } from "./pages/admin/CustomersPage";
import { ProvidersPage } from "./pages/admin/ProvidersPage";
import { KYCPage } from "./pages/admin/KYCPage";
import { CategoriesPage } from "./pages/admin/CategoriesPage";
import { RequestsPage } from "./pages/admin/RequestsPage";
import { MatchingPage } from "./pages/admin/MatchingPage";
import { BookingsPage } from "./pages/admin/BookingsPage";
import { ManpowerPage } from "./pages/admin/ManpowerPage";
import { PaymentsPage } from "./pages/admin/PaymentsPage";
import { SettlementsPage } from "./pages/admin/SettlementsPage";
import { ReviewsPage } from "./pages/admin/ReviewsPage";
import { ComplaintsPage } from "./pages/admin/ComplaintsPage";
import { NotificationsPage } from "./pages/admin/NotificationsPage";
import { LocationsPage } from "./pages/admin/LocationsPage";
import { ReportsPage } from "./pages/admin/ReportsPage";
import { SettingsPage } from "./pages/admin/SettingsPage";
import { AdminsPage } from "./pages/admin/AdminsPage";
import { AuditPage } from "./pages/admin/AuditPage";

export function App() {
    return (
        <ThemeProvider>
            <BrowserRouter>
                <Suspense
                    fallback={
                        <div
                            className="grid min-h-screen place-items-center bg-[#F8F6F1] px-5 text-center font-['Manrope',system-ui,sans-serif] text-sm font-bold text-[#697B76]"
                            role="status"
                        >
                            Preparing your NEXORA experience…
                        </div>
                    }
                >
                    <Routes>
                        {/* Customer Public Landing Page */}
                        <Route path="/" element={<LandingPage />} />

                        {/* Incoming Authentication & Dashboard Routes */}
                        <Route path="/register" element={<RegistrationPage />} />
                        <Route path="/login" element={<LoginPage />} />
                        {/* Customer Portal Workspace */}
                        <Route path="/customer" element={<CustomerLayout />}>
                            <Route
                                index
                                element={<Navigate to="/customer/overview" replace />}
                            />
                            <Route path="overview" element={<CustomerOverviewPage />} />
                            <Route path="services" element={<ExploreServicesPage />} />
                            <Route path="professionals" element={<FindProfessionalsPage />} />
                            <Route path="requests" element={<ServiceRequestsPage />} />
                            <Route path="bookings" element={<CustomerBookingsPage />} />
                            <Route path="manpower" element={<ManpowerRequirementsPage />} />
                            <Route path="messages" element={<CustomerMessagesPage />} />
                            <Route path="notifications" element={<CustomerNotificationsPage />} />
                            <Route path="payments" element={<CustomerPaymentsPage />} />
                            <Route path="reviews" element={<CustomerReviewsPage />} />
                            <Route path="profile" element={<CustomerProfilePage />} />
                            <Route path="addresses" element={<SavedAddressesPage />} />
                            <Route path="support" element={<CustomerSupportPage />} />
                            <Route path="settings" element={<CustomerSettingsPage />} />
                            <Route
                                path="*"
                                element={<Navigate to="/customer/overview" replace />}
                            />
                        </Route>

                        {/* Redirect legacy /customer/dashboard */}
                        <Route
                            path="/customer/dashboard"
                            element={<Navigate to="/customer/overview" replace />}
                        />
                        <Route
                            path="/account"
                            element={<AccountDestinationPage />}
                        />
                        {/* Provider Portal Workspace */}
                        <Route path="/provider" element={<ProviderLayout />}>
                            <Route
                                index
                                element={<Navigate to="/provider/overview" replace />}
                            />
                            <Route path="overview" element={<ProviderOverviewPage />} />
                            <Route path="requests" element={<IncomingRequestsPage />} />
                            <Route path="bookings" element={<MyBookingsPage />} />
                            <Route path="availability" element={<AvailabilityPage />} />
                            <Route path="schedule" element={<MySchedulePage />} />
                            <Route path="profile" element={<MyProfilePage />} />
                            <Route path="services" element={<ServicesSkillsPage />} />
                            <Route path="service-area" element={<ServiceAreaPage />} />
                            <Route path="kyc" element={<KycVerificationPage />} />
                            <Route path="earnings" element={<EarningsPage />} />
                            <Route path="settlements" element={<ProviderSettlementsPage />} />
                            <Route path="reviews" element={<ReviewsRatingsPage />} />
                            <Route path="notifications" element={<ProviderNotificationsPage />} />
                            <Route path="support" element={<HelpSupportPage />} />
                            <Route
                                path="*"
                                element={<Navigate to="/provider/overview" replace />}
                            />
                        </Route>

                        {/* Redirect legacy /provider/dashboard and /provider/pending */}
                        <Route
                            path="/provider/dashboard"
                            element={<Navigate to="/provider/overview" replace />}
                        />
                        <Route
                            path="/provider/pending"
                            element={<Navigate to="/provider/kyc" replace />}
                        />

                        {/* Admin Portal Workspace */}
                        <Route path="/admin" element={<AdminLayout />}>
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
                            <Route path="complaints" element={<ComplaintsPage />} />
                            <Route
                                path="notifications"
                                element={<NotificationsPage />}
                            />
                            <Route path="locations" element={<LocationsPage />} />
                            <Route path="reports" element={<ReportsPage />} />
                            <Route path="settings" element={<SettingsPage />} />
                            <Route path="admins" element={<AdminsPage />} />
                            <Route path="audit" element={<AuditPage />} />
                            {/* Catch-all admin fallback */}
                            <Route
                                path="*"
                                element={<Navigate to="/admin/overview" replace />}
                            />
                        </Route>

                        {/* Global Fallback */}
                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />
                    </Routes>
                </Suspense>
            </BrowserRouter>
        </ThemeProvider>
    );
}

export default App;
