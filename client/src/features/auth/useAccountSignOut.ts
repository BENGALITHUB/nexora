import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthApiError, logout } from "./authApi";

export function useAccountSignOut() {
    const navigate = useNavigate();
    const [signingOut, setSigningOut] = useState(false);
    const [signOutError, setSignOutError] = useState("");

    async function signOut() {
        setSigningOut(true);
        setSignOutError("");
        try {
            await logout();
            navigate("/login", { replace: true });
        } catch (error) {
            if (error instanceof AuthApiError && error.status === 401) {
                navigate("/login", { replace: true });
            } else {
                setSignOutError("Could not sign out. Please try again.");
            }
        } finally {
            setSigningOut(false);
        }
    }

    return { signOut, signingOut, signOutError };
}
