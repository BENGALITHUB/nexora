import { lazy } from "react";
import { Route } from "react-router-dom";

// Lazy-loaded Authentication and Onboarding Pages
const RegistrationPage = lazy(() =>
    import("../pages/auth/RegistrationPage").then((module) => ({
        default: module.RegistrationPage,
    }))
);

const LoginPage = lazy(() =>
    import("../pages/auth/LoginPage").then((module) => ({
        default: module.LoginPage,
    }))
);

const AccountDestinationPage = lazy(() =>
    import("../pages/auth/AccountDestinationPage").then((module) => ({
        default: module.AccountDestinationPage,
    }))
);

export const authRoutes = (
    <>
        <Route path="/register" element={<RegistrationPage />} />
        <Route
            path="/register/customer"
            element={<RegistrationPage initialRole="customer" />}
        />
        <Route
            path="/register/provider"
            element={<RegistrationPage initialRole="provider" />}
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/account" element={<AccountDestinationPage />} />
    </>
);
