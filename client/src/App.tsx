import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { AdminLayout } from "./layouts/AdminLayout";
import { AdminsPage } from "./pages/admin/AdminsPage";
import { AuditPage } from "./pages/admin/AuditPage";
import { BookingsPage } from "./pages/admin/BookingsPage";
import { CategoriesPage } from "./pages/admin/CategoriesPage";
import { ComplaintsPage } from "./pages/admin/ComplaintsPage";
import { CustomersPage } from "./pages/admin/CustomersPage";
import { KYCPage } from "./pages/admin/KYCPage";
import { LocationsPage } from "./pages/admin/LocationsPage";
import { ManpowerPage } from "./pages/admin/ManpowerPage";
import { MatchingPage } from "./pages/admin/MatchingPage";
import { NotificationsPage } from "./pages/admin/NotificationsPage";
import { OverviewPage } from "./pages/admin/OverviewPage";
import { PaymentsPage } from "./pages/admin/PaymentsPage";
import { ProvidersPage } from "./pages/admin/ProvidersPage";
import { ReportsPage } from "./pages/admin/ReportsPage";
import { RequestsPage } from "./pages/admin/RequestsPage";
import { ReviewsPage } from "./pages/admin/ReviewsPage";
import { SettingsPage } from "./pages/admin/SettingsPage";
import { SettlementsPage } from "./pages/admin/SettlementsPage";
import { LandingPage } from "./pages/customer/LandingPage";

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
                        <Route path="/" element={<LandingPage />} />
                        <Route path="/register" element={<RegistrationPage />} />
                        <Route path="/login" element={<LoginPage />} />
                        <Route
                            path="/customer/dashboard"
                            element={<AccountDestinationPage />}
                        />
                        <Route
                            path="/provider/dashboard"
                            element={<AccountDestinationPage />}
                        />
                        <Route
                            path="/provider/pending"
                            element={<AccountDestinationPage />}
                        />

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
                            <Route path="settlements" element={<SettlementsPage />} />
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
                            <Route
                                path="*"
                                element={<Navigate to="/admin/overview" replace />}
                            />
                        </Route>

                        <Route
                            path="*"
                            element={<Navigate to="/admin/overview" replace />}
                        />
                    </Routes>
                </Suspense>
            </BrowserRouter>
        </ThemeProvider>
    );
}

export default App;
