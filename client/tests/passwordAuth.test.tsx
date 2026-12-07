// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { LoginPage } from "../src/pages/auth/LoginPage";
import { PasswordLinkPage } from "../src/pages/auth/PasswordRecoveryPage";
import { ChangePasswordForm } from "../src/features/auth/ChangePasswordForm";
import * as auth from "../src/features/auth/authApi";

vi.mock("../src/services/mediaService", () => ({
    useMediaManifest: () => ({
        getMediaUrl: (_key: string, fallback: string) => fallback,
    }),
}));

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
});

it("signs in with email and password and routes a provider by the API response", async () => {
    const signIn = vi.spyOn(auth, "signInWithPassword").mockResolvedValue({
        user: {
            id: "provider-1",
            email: "provider@example.com",
            role: "provider",
            status: "active",
            fullName: "Provider",
            emailVerified: true,
            phoneVerified: false,
        },
    });
    render(
        <MemoryRouter initialEntries={["/login"]}>
            <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route
                    path="/provider/overview"
                    element={<p>Provider Dashboard</p>}
                />
            </Routes>
        </MemoryRouter>
    );
    expect(
        screen.getByRole("link", { name: "Forgot Password" })
    ).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByText(/email otp/i)).not.toBeInTheDocument();
    const passwordInput = screen.getByLabelText("Password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");
    fireEvent.change(screen.getByLabelText("Registered Email Address"), {
        target: { value: "provider@example.com" },
    });
    fireEvent.change(passwordInput, { target: { value: "Apricot kettle 53" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Provider Dashboard")).toBeInTheDocument();
    expect(signIn).toHaveBeenCalledWith(
        "provider@example.com",
        "Apricot kettle 53"
    );
});

it("keeps a setup token out of the address bar and returns to sign-in after submission", async () => {
    const token = "a".repeat(64);
    window.history.replaceState(null, "", `/set-password#token=${token}`);
    const save = vi.spyOn(auth, "savePasswordFromLink").mockResolvedValue({});
    render(
        <MemoryRouter initialEntries={["/set-password"]}>
            <Routes>
                <Route
                    path="/set-password"
                    element={<PasswordLinkPage mode="set" />}
                />
                <Route path="/login" element={<p>Sign-in page</p>} />
            </Routes>
        </MemoryRouter>
    );
    expect(window.location.hash).toBe("");
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("New password"), {
        target: { value: "Apricot kettle 53" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
        target: { value: "Apricot kettle 53" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    expect(await screen.findByText("Sign-in page")).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith("set", token, "Apricot kettle 53");
});

it("confirms password changes after the API succeeds", async () => {
    const change = vi
        .spyOn(auth, "changeAccountPassword")
        .mockResolvedValue({});
    render(<ChangePasswordForm />);
    fireEvent.change(screen.getByLabelText("Current password"), {
        target: { value: "Apricot kettle 53" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
        target: { value: "Forest echo lantern 72" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
        target: { value: "Forest echo lantern 72" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
        "Your password was changed successfully."
    );
    expect(change).toHaveBeenCalledWith(
        "Apricot kettle 53",
        "Forest echo lantern 72"
    );
    expect(screen.getByLabelText("Current password")).toHaveValue("");
});
