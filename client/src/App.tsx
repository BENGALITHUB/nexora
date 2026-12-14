import { Suspense } from "react";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import { AppRoutes } from "./routes";

export function App() {
    return (
        <ThemeProvider>
            <BrowserRouter>
                <Suspense
                    fallback={
                        <div
                            className="grid min-h-screen place-items-center bg-[#FAF9F5] dark:bg-[#0B1D14] px-5 text-center font-['Inter','Manrope',system-ui,sans-serif] antialiased text-sm font-semibold text-[#5F6D66] dark:text-[#96ABA0]"
                            role="status"
                        >
                            Preparing your NEXORA experience…
                        </div>
                    }
                >
                    <AppRoutes />
                </Suspense>
            </BrowserRouter>
        </ThemeProvider>
    );
}

export default App;
