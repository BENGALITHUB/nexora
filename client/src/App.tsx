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
                            className="grid min-h-screen place-items-center bg-[#F8F6F1] px-5 text-center font-['Manrope',system-ui,sans-serif] text-sm font-bold text-[#697B76]"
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
