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

const ForgotPasswordPage = lazy(() =>
    import("../pages/auth/ForgotPasswordPage").then((module) => ({
        default: module.ForgotPasswordPage,
    }))
);

const ResetPasswordPage = lazy(() =>
    import("../pages/auth/ResetPasswordPage").then((module) => ({
        default: module.ResetPasswordPage,
    }))
);

const ChangePasswordPage = lazy(() =>
    import("../pages/auth/ChangePasswordPage").then((module) => ({
        default: module.ChangePasswordPage,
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
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/account" element={<AccountDestinationPage />} />
    </>
);
