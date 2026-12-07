import { Route, Navigate } from "react-router-dom";
import { CustomerLayout } from "../layouts/CustomerLayout";
import { PublicAccountRoute } from "./PublicAccountRoute";
import {
    CustomerOverviewPage,
    ExploreServicesPage,
    FindProfessionalsPage,
    ProviderProfileDetailPage,
    ServiceRequestsPage,
    OngoingEnquiriesPage,
    OngoingEngagementsPage,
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
    LandingPage,
} from "../pages/customer";

export const customerRoutes = (
    <>
        {/* Customer Public Landing Page */}
        <Route path="/" element={<LandingPage />} />

        {/* Customer Portal Workspace */}
        <Route
            path="/customer"
            element={
                <PublicAccountRoute role="customer">
                    <CustomerLayout />
                </PublicAccountRoute>
            }
        >
            <Route
                index
                element={<Navigate to="/customer/overview" replace />}
            />
            <Route path="overview" element={<CustomerOverviewPage />} />
            <Route path="services" element={<ExploreServicesPage />} />
            <Route path="professionals" element={<FindProfessionalsPage />} />
            <Route
                path="professionals/:providerId"
                element={<ProviderProfileDetailPage />}
            />
            <Route path="requests" element={<ServiceRequestsPage />} />
            <Route path="ongoing-enquiries" element={<OngoingEnquiriesPage />} />
            <Route path="ongoing-engagements" element={<OngoingEngagementsPage />} />
            <Route path="bookings" element={<CustomerBookingsPage />} />
            <Route path="bookings/:bookingId" element={<CustomerBookingsPage />} />
            <Route path="manpower" element={<ManpowerRequirementsPage />} />
            <Route path="messages" element={<CustomerMessagesPage />} />
            <Route
                path="notifications"
                element={<CustomerNotificationsPage />}
            />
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
    </>
);
