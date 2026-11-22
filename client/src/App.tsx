import { LandingPage } from "./pages/customer/LandingPage";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";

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

function App() {
    return (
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
                </Routes>
            </Suspense>
        </BrowserRouter>
    );
}

export default App;
