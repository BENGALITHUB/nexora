// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as adminApi from "../src/features/admin/adminManagementApi";
import * as authApi from "../src/features/auth/authApi";
import { CustomerRegistration } from "../src/features/registration/CustomerRegistration";
import {
    PolicyFullModal,
    RegistrationPolicySection,
} from "../src/features/registration/RegistrationPolicies";
import { LegalPoliciesPage } from "../src/pages/admin/LegalPoliciesPage";
import { RegistrationPage } from "../src/pages/auth/RegistrationPage";
import { useForm } from "react-hook-form";
import { useState } from "react";

vi.mock("../src/services/mediaService", () => ({
    useMediaManifest: () => ({
        getMediaUrl: (_key: string, fallback: string) => fallback,
    }),
}));

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function AdminOutletWrapper({ policyType }: { policyType: "terms" | "privacy" }) {
    return (
        <MemoryRouter>
            <Routes>
                <Route
                    path="/"
                    element={<Outlet context={{ showToast: vi.fn() }} />}
                >
                    <Route
                        index
                        element={<LegalPoliciesPage policyType={policyType} />}
                    />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

function StandalonePolicyHarness({
    roleLabel,
    policies,
}: {
    roleLabel: "Customer" | "Service Provider";
    policies: authApi.RoleLegalPolicySet;
}) {
    const { register } = useForm({
        defaultValues: { termsAccepted: false, privacyAcknowledged: false },
    });
    const [modalType, setModalType] = useState<"terms" | "privacy" | null>(null);

    return (
        <div>
            <RegistrationPolicySection
                roleLabel={roleLabel}
                policies={policies}
                termsCheckbox={{
                    id: "test-terms",
                    label: "Accept Terms",
                    input: register("termsAccepted"),
                }}
                privacyCheckbox={{
                    id: "test-privacy",
                    label: "Accept Privacy",
                    input: register("privacyAcknowledged"),
                }}
                onViewPolicy={setModalType}
            />
            <PolicyFullModal
                isOpen={Boolean(modalType)}
                roleLabel={roleLabel}
                policyType={modalType ?? "terms"}
                points={
                    modalType === "privacy"
                        ? policies.privacyPolicy
                        : policies.termsAndConditions
                }
                onClose={() => setModalType(null)}
            />
        </div>
    );
}

describe("Admin Legal Policies Editor", () => {
    it("allows Admin to add points one by one separately for Customer and Provider and save", async () => {
        vi.spyOn(adminApi, "getPlatformPreferences").mockResolvedValue({
            matching: {} as never,
            commission: {} as never,
            cancellation: {} as never,
            locations: { supportedDistricts: [] },
            notifications: {} as never,
            legalPolicies: {
                customer: {
                    termsAndConditions: ["Existing customer point 1"],
                    privacyPolicy: ["Existing customer privacy 1"],
                },
                provider: {
                    termsAndConditions: ["Existing provider point 1"],
                    privacyPolicy: ["Existing provider privacy 1"],
                },
            },
        });

        const updateSpy = vi
            .spyOn(adminApi, "updatePlatformPreferences")
            .mockResolvedValue({
                legalPolicies: {
                    customer: {
                        termsAndConditions: [
                            "Existing customer point 1",
                            "Customer point 2",
                        ],
                    },
                    provider: {
                        termsAndConditions: [
                            "Existing provider point 1",
                            "Provider point 2",
                        ],
                    },
                },
            } as never);

        render(<AdminOutletWrapper policyType="terms" />);

        await screen.findByDisplayValue("Existing customer point 1");

        fireEvent.change(
            screen.getByLabelText("New customer Terms & Conditions point"),
            { target: { value: "Customer point 2" } }
        );
        fireEvent.click(screen.getByRole("button", { name: /Add Point/i }));
        expect(
            screen.getByDisplayValue("Customer point 2")
        ).toBeInTheDocument();

        // Switch to Provider tab and add a provider-specific point
        fireEvent.click(
            screen.getByRole("button", { name: /Provider Terms & Conditions/i })
        );
        await screen.findByDisplayValue("Existing provider point 1");

        fireEvent.change(
            screen.getByLabelText("New provider Terms & Conditions point"),
            { target: { value: "Provider point 2" } }
        );
        fireEvent.click(screen.getByRole("button", { name: /Add Point/i }));

        fireEvent.click(
            screen.getByRole("button", { name: /Save Terms & Conditions/i })
        );

        await screen.findByText(
            /Terms & Conditions saved for Customers and Service Providers/i
        );
        expect(updateSpy).toHaveBeenCalledWith({
            legalPolicies: {
                customer: {
                    termsAndConditions: [
                        "Existing customer point 1",
                        "Customer point 2",
                    ],
                },
                provider: {
                    termsAndConditions: [
                        "Existing provider point 1",
                        "Provider point 2",
                    ],
                },
            },
        });
    });
});

describe("Registration Policy Preview & Full Modal", () => {
    it("shows first 2 Terms & Conditions and first 2 Privacy Policy points, two checkboxes, and opens full details in modal", async () => {
        const policies: authApi.RoleLegalPolicySet = {
            termsAndConditions: [
                "Term point one",
                "Term point two",
                "Term point three full only",
            ],
            privacyPolicy: [
                "Privacy point one",
                "Privacy point two",
                "Privacy point three full only",
            ],
            updatedAt: "2026-12-01T00:00:00.000Z",
        };

        render(
            <StandalonePolicyHarness
                roleLabel="Service Provider"
                policies={policies}
            />
        );

        // Two visible points each
        expect(screen.getByText("Term point one")).toBeInTheDocument();
        expect(screen.getByText("Term point two")).toBeInTheDocument();
        expect(
            screen.queryByText("Term point three full only")
        ).not.toBeInTheDocument();

        expect(screen.getByText("Privacy point one")).toBeInTheDocument();
        expect(screen.getByText("Privacy point two")).toBeInTheDocument();
        expect(
            screen.queryByText("Privacy point three full only")
        ).not.toBeInTheDocument();

        // Two checkboxes present
        expect(screen.getByLabelText("Accept Terms")).toBeInTheDocument();
        expect(screen.getByLabelText("Accept Privacy")).toBeInTheDocument();

        // Open full Terms & Conditions
        fireEvent.click(
            screen.getByRole("button", { name: /View full Terms & Conditions/i })
        );
        expect(
            await screen.findByText("Term point three full only")
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        await waitFor(() => {
            expect(
                screen.queryByText("Term point three full only")
            ).not.toBeInTheDocument();
        });

        // Open full Privacy Policy
        fireEvent.click(
            screen.getByRole("button", { name: /View full Privacy Policy/i })
        );
        expect(
            await screen.findByText("Privacy point three full only")
        ).toBeInTheDocument();
    });

    it("loads role-specific policies on RegistrationPage and opens full modal from footer", async () => {
        vi.spyOn(authApi, "getRegistrationLegalPolicies").mockResolvedValue({
            customer: {
                termsAndConditions: ["Cust T1", "Cust T2", "Cust T3"],
                privacyPolicy: ["Cust P1", "Cust P2", "Cust P3"],
                updatedAt: null,
            },
            provider: {
                termsAndConditions: ["Prov T1", "Prov T2", "Prov T3"],
                privacyPolicy: ["Prov P1", "Prov P2", "Prov P3"],
                updatedAt: null,
            },
        });

        render(
            <MemoryRouter initialEntries={["/register/provider"]}>
                <RegistrationPage initialRole="provider" />
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(authApi.getRegistrationLegalPolicies).toHaveBeenCalledOnce();
        });

        const footer = document.querySelector("footer")!;
        fireEvent.click(
            within(footer).getByRole("button", { name: "Terms and Conditions" })
        );

        expect(await screen.findByText("Prov T3")).toBeInTheDocument();
        expect(screen.queryByText("Cust T3")).not.toBeInTheDocument();
    });
});
