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
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as authApi from "../src/features/auth/authApi";
import {
    clearPostalPinCodeCache,
    fetchPostalPinCode,
    sanitizePinCodeInput,
    sanitizePostalValue,
} from "../src/features/registration/postalPinCodeApi";
import { RegistrationPage } from "../src/pages/auth/RegistrationPage";

vi.mock("../src/services/mediaService", () => ({
    useMediaManifest: () => ({
        getMediaUrl: (_key: string, fallback: string) => fallback,
    }),
}));

function jsonResponse(body: unknown, ok = true, status = 200): Response {
    return {
        ok,
        status,
        json: async () => body,
    } as Response;
}

async function advanceCustomerToLocationStep() {
    vi.spyOn(authApi, "sendEmailOtp").mockResolvedValue({
        challengeId: "11111111-1111-4111-8111-111111111111",
        expiresInSeconds: 300,
        resendAvailableInSeconds: 30,
    });
    vi.spyOn(authApi, "verifyEmailOtp").mockResolvedValue({
        challengeId: "11111111-1111-4111-8111-111111111111",
    });

    render(
        <MemoryRouter initialEntries={["/register/customer"]}>
            <RegistrationPage initialRole="customer" />
        </MemoryRouter>
    );

    const step1Section = screen
        .getByText(/Tell us about yourself\./i)
        .closest("section")!;
    const s1 = within(step1Section);

    fireEvent.change(s1.getByLabelText(/Full Name/i), {
        target: { value: "Ananya Sen" },
    });
    fireEvent.change(s1.getByLabelText(/Mobile Number/i), {
        target: { value: "9876543210" },
    });
    fireEvent.change(s1.getByPlaceholderText("name@example.com"), {
        target: { value: "ananya@example.com" },
    });

    fireEvent.click(s1.getByRole("button", { name: /Verify Email/i }));
    await s1.findByLabelText("Verification code digit 1");
    for (let i = 1; i <= 6; i += 1) {
        fireEvent.change(
            s1.getByLabelText(`Verification code digit ${i}`),
            { target: { value: String(i) } }
        );
    }
    fireEvent.click(s1.getByRole("button", { name: "Verify Code" }));

    await s1.findByText("Email Verified");
    const customerForm = step1Section.closest("form")!;
    fireEvent.click(
        within(customerForm).getByRole("button", { name: "Continue" })
    );
    const locationHeading = await screen.findByText(/Where should we serve you\?/i);
    return {
        customerForm,
        loc: within(locationHeading.closest("section")!),
    };
}

describe("postalPinCodeApi", () => {
    beforeEach(() => {
        clearPostalPinCodeCache();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("sanitizes PIN input to numeric max 6 digits and normalizes NA placeholders", () => {
        expect(sanitizePinCodeInput("70a0-15b29")).toBe("700152");
        expect(sanitizePostalValue("  Kolkatta  ")).toBe("Kolkatta");
        expect(sanitizePostalValue("NA")).toBe("");
        expect(sanitizePostalValue("N/A")).toBe("");
        expect(sanitizePostalValue(null)).toBe("");
    });

    it("handles Status=Error, empty PostOffice array, and network failure safely", async () => {
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockResolvedValueOnce(
                jsonResponse([
                    {
                        Message: "No records found",
                        Status: "Error",
                        PostOffice: null,
                    },
                ])
            )
            .mockResolvedValueOnce(
                jsonResponse([
                    {
                        Message: "Success",
                        Status: "Success",
                        PostOffice: [],
                    },
                ])
            )
            .mockRejectedValueOnce(new TypeError("Failed to fetch"));

        const invalidRes = await fetchPostalPinCode("000000");
        expect(invalidRes.status).toBe("invalid");

        const emptyRes = await fetchPostalPinCode("700999");
        expect(emptyRes.status).toBe("invalid");

        const netRes = await fetchPostalPinCode("700001");
        expect(netRes.status).toBe("network_error");
        expect(fetchMock).toHaveBeenCalledTimes(3);
    });
});

describe("Registration Page PIN Code integration", () => {
    beforeEach(() => {
        clearPostalPinCodeCache();
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it("fetches and populates location fields on 6-digit PIN, supports post office dropdown, manual edits, and submission", async () => {
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockImplementation(async (input) => {
                const url = String(input);
                if (url.endsWith("/700001")) {
                    return jsonResponse([
                        {
                            Message: "Number of pincode(s) found:2",
                            Status: "Success",
                            PostOffice: [
                                {
                                    Name: "Council House Street",
                                    BranchType: "Sub Post Office",
                                    DeliveryStatus: "Non-Delivery",
                                    District: "Kolkata",
                                    Division: "Kolkata Central",
                                    Region: "Calcutta",
                                    Block: "Kolkata",
                                    State: "West Bengal",
                                    Pincode: "700001",
                                },
                                {
                                    Name: "Kolkatta ",
                                    BranchType: "Head Post Office",
                                    DeliveryStatus: "Delivery",
                                    District: "Kolkata",
                                    Division: "Kolkata GPO",
                                    Region: "Calcutta",
                                    Block: "NA",
                                    State: "West Bengal",
                                    Pincode: "700001",
                                },
                            ],
                        },
                    ]);
                }
                return jsonResponse([
                    {
                        Message: "No records found",
                        Status: "Error",
                        PostOffice: null,
                    },
                ]);
            });

        const registerSpy = vi
            .spyOn(authApi, "registerCustomer")
            .mockResolvedValue({
                user: {
                    id: "cust-1",
                    email: "ananya@example.com",
                    fullName: "Ananya Sen",
                    role: "customer",
                    status: "pending",
                    emailVerified: true,
                    phoneVerified: false,
                },
            });

        const { customerForm, loc } = await advanceCustomerToLocationStep();
        const formScope = within(customerForm);

        const pinInput = loc.getByLabelText(/PIN Code/i) as HTMLInputElement;
        fireEvent.change(pinInput, { target: { value: "70a00b019" } });
        expect(pinInput.value).toBe("700001");

        await loc.findByText(/PIN code verified/i);
        expect(fetchMock).toHaveBeenCalledWith(
            "https://api.postalpincode.in/pincode/700001",
            expect.objectContaining({ method: "GET" })
        );

        const stateInput = loc.getByLabelText(/State/i) as HTMLInputElement;
        const districtInput = loc.getByLabelText(/District/i) as HTMLInputElement;
        const cityInput = loc.getByLabelText(/City \/ Town/i) as HTMLInputElement;
        const blockInput = loc.getByLabelText(/Block/i) as HTMLInputElement;
        const divisionInput = loc.getByLabelText(/Division/i) as HTMLInputElement;
        const regionInput = loc.getByLabelText(/Region/i) as HTMLInputElement;
        const poSelect = loc.getByLabelText(/Post Office/i) as HTMLSelectElement;

        expect(stateInput.value).toBe("West Bengal");
        expect(districtInput.value).toBe("Kolkata");
        expect(cityInput.value).toBe("Kolkata");
        expect(blockInput.value).toBe("Kolkata");
        expect(divisionInput.value).toBe("Kolkata Central");
        expect(regionInput.value).toBe("Calcutta");
        expect(poSelect.tagName).toBe("SELECT");

        // User manually edits City / Town, then switches Post Office in dropdown
        fireEvent.change(cityInput, { target: { value: "BBD Bagh" } });
        fireEvent.change(poSelect, { target: { value: "Kolkatta" } });

        await waitFor(() => {
            expect(divisionInput.value).toBe("Kolkata GPO");
        });
        expect(blockInput.value).toBe("");
        expect(cityInput.value).toBe("BBD Bagh");

        // Switch Post Office dropdown to manual entry and back
        fireEvent.change(poSelect, { target: { value: "__manual__" } });
        const manualPoInput = loc.getByLabelText(/Post Office/i) as HTMLInputElement;
        expect(manualPoInput.tagName).toBe("INPUT");
        fireEvent.change(manualPoInput, { target: { value: "Custom PO" } });
        expect(manualPoInput.value).toBe("Custom PO");

        fireEvent.click(
            loc.getByRole("button", { name: /Choose from 2 fetched post offices/i })
        );
        const restoredSelect = loc.getByLabelText(/Post Office/i) as HTMLSelectElement;
        expect(restoredSelect.tagName).toBe("SELECT");
        fireEvent.change(restoredSelect, { target: { value: "Kolkatta" } });

        fireEvent.change(loc.getByLabelText(/Full Address/i), {
            target: { value: "12 Dalhousie Square East, Floor 3" },
        });

        fireEvent.click(formScope.getByRole("button", { name: "Continue" }));
        await formScope.findByText(/Review your customer information/i);

        fireEvent.click(formScope.getByLabelText(/Terms and Conditions/i));
        fireEvent.click(formScope.getByLabelText(/Privacy Policy/i));
        fireEvent.click(formScope.getByRole("button", { name: /Create Account/i }));

        await screen.findByText(/Welcome to NEXORA\./i);
        expect(registerSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                state: "West Bengal",
                district: "Kolkata",
                city: "BBD Bagh",
                pinCode: "700001",
                postOffice: "Kolkatta",
                division: "Kolkata GPO",
                region: "Calcutta",
                address: "12 Dalhousie Square East, Floor 3",
            }),
            "11111111-1111-4111-8111-111111111111"
        );
    });

    it("shows loading indicator, handles invalid PIN, handles network failure with retry, and prevents stale response overwrite", async () => {
        let resolveSlow700001: ((res: Response) => void) | undefined;
        let failOnce = true;

        vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
            const url = String(input);
            if (url.endsWith("/700001")) {
                return new Promise<Response>((resolve) => {
                    resolveSlow700001 = resolve;
                });
            }
            if (url.endsWith("/110001")) {
                return Promise.resolve(
                    jsonResponse([
                        {
                            Message: "Number of pincode(s) found:1",
                            Status: "Success",
                            PostOffice: [
                                {
                                    Name: "Connaught Place",
                                    BranchType: "Sub Post Office",
                                    District: "New Delhi",
                                    Division: "New Delhi Central",
                                    Region: "Delhi",
                                    Block: "New Delhi",
                                    State: "Delhi",
                                    Pincode: "110001",
                                },
                            ],
                        },
                    ])
                );
            }
            if (url.endsWith("/700152")) {
                if (failOnce) {
                    failOnce = false;
                    return Promise.reject(new TypeError("Network down"));
                }
                return Promise.resolve(
                    jsonResponse([
                        {
                            Message: "Number of pincode(s) found:1",
                            Status: "Success",
                            PostOffice: [
                                {
                                    Name: "Panchpota",
                                    BranchType: "Sub Post Office",
                                    District: "South 24 Parganas",
                                    Division: "South Presidency",
                                    Region: "Calcutta",
                                    Block: "NA",
                                    State: "West Bengal",
                                    Pincode: "700152",
                                },
                            ],
                        },
                    ])
                );
            }
            return Promise.resolve(
                jsonResponse([
                    {
                        Message: "No records found",
                        Status: "Error",
                        PostOffice: null,
                    },
                ])
            );
        });

        const { loc } = await advanceCustomerToLocationStep();

        const pinInput = loc.getByLabelText(/PIN Code/i) as HTMLInputElement;
        const districtInput = loc.getByLabelText(/District/i) as HTMLInputElement;

        // 1. Trigger slow request for 700001 -> loading indicator appears
        fireEvent.change(pinInput, { target: { value: "700001" } });
        expect(
            await loc.findByText(/Looking up postal details/i)
        ).toBeInTheDocument();

        // 2. User immediately changes PIN to 110001 before 700001 resolves
        fireEvent.change(pinInput, { target: { value: "110001" } });
        await loc.findByText(/Connaught Place/i);
        expect(districtInput.value).toBe("New Delhi");

        // Resolve stale 700001 response late -> must NOT overwrite New Delhi
        resolveSlow700001?.(
            jsonResponse([
                {
                    Message: "Success",
                    Status: "Success",
                    PostOffice: [
                        {
                            Name: "Council House Street",
                            District: "Kolkata",
                            State: "West Bengal",
                            Block: "Kolkata",
                            Division: "Kolkata Central",
                            Region: "Calcutta",
                            Pincode: "700001",
                        },
                    ],
                },
            ])
        );
        await waitFor(() => {
            expect(districtInput.value).toBe("New Delhi");
        });

        // 3. Invalid PIN code shows error
        fireEvent.change(pinInput, { target: { value: "000000" } });
        await loc.findByText(/Invalid PIN code/i);

        // 4. Manually edit district, then hit network error on 700152 and retry
        fireEvent.change(districtInput, { target: { value: "Manual District" } });
        fireEvent.change(pinInput, { target: { value: "700152" } });
        await loc.findByText(/network or timeout issue/i);

        fireEvent.click(loc.getByRole("button", { name: /Retry/i }));
        await loc.findByText(/PIN code verified/i);

        // Manually edited district is preserved; state & post office are updated
        expect(districtInput.value).toBe("Manual District");
        expect((loc.getByLabelText(/Post Office/i) as HTMLInputElement).value).toBe(
            "Panchpota"
        );
    });

    it("works on Provider Registration Step 01 as well", async () => {
        vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
            if (String(input).endsWith("/736135")) {
                return jsonResponse([
                    {
                        Message: "Number of pincode(s) found:1",
                        Status: "Success",
                        PostOffice: [
                            {
                                Name: "Dinhata",
                                BranchType: "Sub Post Office",
                                District: "Cooch Behar",
                                Division: "Cooch Behar",
                                Region: "North Bengal",
                                Block: "Dinhata I",
                                State: "West Bengal",
                                Pincode: "736135",
                            },
                        ],
                    },
                ]);
            }
            return jsonResponse({ success: false }, false, 404);
        });

        render(
            <MemoryRouter initialEntries={["/register/provider"]}>
                <RegistrationPage initialRole="provider" />
            </MemoryRouter>
        );

        const pinInput = screen.getByLabelText(/PIN Code/i);
        fireEvent.change(pinInput, { target: { value: "736135" } });

        await screen.findByText(/PIN code verified/i);
        expect(
            (screen.getByLabelText(/District/i) as HTMLInputElement).value
        ).toBe("Cooch Behar");
        expect(
            (screen.getByLabelText(/Division/i) as HTMLInputElement).value
        ).toBe("Cooch Behar");
        expect(
            (screen.getByLabelText(/Region/i) as HTMLInputElement).value
        ).toBe("North Bengal");
    });
});
