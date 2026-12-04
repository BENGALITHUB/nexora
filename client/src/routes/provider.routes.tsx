import { Route, Navigate } from "react-router-dom";
import { ProviderLayout } from "../layouts/ProviderLayout";
import { PublicAccountRoute } from "./PublicAccountRoute";
import {
    ProviderOverviewPage,
    IncomingRequestsPage,
    ProviderOngoingEnquiriesPage,
    ProviderProposalsPage,
    ProviderOngoingEngagementsPage,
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
    ProviderMessagesPage,
    HelpSupportPage,
} from "../pages/provider";

export const providerRoutes = (
    <>
        {/* Provider Portal Workspace */}
        <Route
            path="/provider"
            element={
                <PublicAccountRoute role="provider">
                    <ProviderLayout />
                </PublicAccountRoute>
            }
        >
            <Route
                index
                element={<Navigate to="/provider/overview" replace />}
            />
            <Route path="overview" element={<ProviderOverviewPage />} />
            <Route path="requests" element={<IncomingRequestsPage />} />
            <Route
                path="ongoing-enquiries"
                element={<ProviderOngoingEnquiriesPage />}
            />
            <Route path="proposals" element={<ProviderProposalsPage />} />
            <Route
                path="ongoing-engagements"
                element={<ProviderOngoingEngagementsPage />}
            />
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
            <Route
                path="notifications"
                element={<ProviderNotificationsPage />}
            />
            <Route path="messages" element={<ProviderMessagesPage />} />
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
    </>
);
