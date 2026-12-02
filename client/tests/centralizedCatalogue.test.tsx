// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import CategoriesPage from "../src/pages/admin/CategoriesPage";
import { ServicesSkillsPage } from "../src/pages/provider/ServicesSkillsPage";
import { providerProfessionalSchema } from "../src/features/registration/registrationSchemas";

describe("Centralized Admin-Controlled Service Catalogue Frontend", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("renders 3-level Admin catalogue, 'Price on request' for 0 tariff, and filters deactivated items in Customer Preview", async () => {
        const mockAdminCatalogue = {
            items: [
                {
                    id: "cat-solar",
                    name: "Solar & Inverter",
                    slug: "solar-inverter",
                    icon: "Zap",
                    description: "Solar diagnostics and inverter support",
                    startingPrice: 0,
                    subcategories: ["Inverter Repair", "Other"],
                    subcategoryDetails: [
                        {
                            id: "sub-inv",
                            name: "Inverter Repair",
                            slug: "inverter-repair",
                            description: "Battery and inverter checks",
                            active: true,
                            services: [
                                {
                                    id: "svc-active",
                                    name: "Battery Load Check",
                                    slug: "battery-load-check",
                                    description: "Inspect inverter backup load",
                                    basePrice: 0,
                                    estimatedDuration: "1 hour",
                                    active: true,
                                    keywords: ["inverter"],
                                },
                                {
                                    id: "svc-hidden",
                                    name: "Retired Panel Wash",
                                    slug: "retired-panel-wash",
                                    description: "Deactivated service",
                                    basePrice: 400,
                                    estimatedDuration: "1 hour",
                                    active: false,
                                    keywords: [],
                                },
                            ],
                        },
                    ],
                    questions: [],
                    servicesCount: 2,
                    activeServicesCount: 1,
                    providersCount: 3,
                    active: true,
                    order: 1,
                },
            ],
            summary: {
                activeCategoriesCount: 1,
                totalCategoriesCount: 1,
                totalSubcategories: 1,
                totalServices: 2,
                totalMicroServices: 2,
                minBaseTariff: 0,
                minBaseTariffCategories: ["Solar & Inverter"],
                avgJobTicket: 0,
                bookingsCount: 0,
            },
        };

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ success: true, data: mockAdminCatalogue }),
        } as Response);

        render(
            <MemoryRouter>
                <CategoriesPage />
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getAllByText("Solar & Inverter").length).toBeGreaterThan(0);
        });
        expect(screen.getAllByText("Price on request").length).toBeGreaterThan(0);

        // Expand hierarchy
        fireEvent.click(screen.getByText("Manage Hierarchy"));
        expect(screen.getByText("Inverter Repair")).toBeInTheDocument();
        expect(screen.getByText("Battery Load Check")).toBeInTheDocument();
        expect(screen.getByText("Retired Panel Wash")).toBeInTheDocument();

        // Open Customer Preview -> only active service should be shown
        fireEvent.click(screen.getByText("Preview"));
        await waitFor(() => {
            expect(screen.getByText("Customer Portal Preview")).toBeInTheDocument();
        });
        // "Retired Panel Wash" appears only once (in Admin hierarchy), not duplicated in Preview modal
        expect(screen.getAllByText("Retired Panel Wash")).toHaveLength(1);
    });

    it("loads dynamic catalogue in Provider ServicesSkillsPage and preserves historical categories", async () => {
        const publicCatalogue = [
            {
                id: "cat-1",
                name: "Solar & Inverter",
                slug: "solar-inverter",
                icon: "Zap",
                description: "Solar diagnostics",
                startingPrice: 0,
                active: true,
                subcategories: ["Inverter Repair"],
                subcategoryDetails: [
                    {
                        id: "sub-1",
                        name: "Inverter Repair",
                        slug: "inverter-repair",
                        description: "Battery & inverter",
                        active: true,
                        services: [
                            {
                                id: "svc-1",
                                name: "Inverter Setup",
                                slug: "inverter-setup",
                                description: "Setup",
                                basePrice: 350,
                                estimatedDuration: "1 hour",
                                active: true,
                                keywords: [],
                            },
                        ],
                    },
                ],
            },
        ];

        globalThis.fetch = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ success: true, data: publicCatalogue }),
        } as Response);

        const mockProfile = {
            id: "prov-1",
            fullName: "Ravi Kumar",
            email: "ravi@example.com",
            mobile: "9876543210",
            role: "provider",
            status: "active",
            providerProfile: {
                mainCategory: "Legacy Trade",
                additionalCategories: [],
                skills: ["Inverter Setup"],
                yearsExperience: 5,
                serviceArea: "Kolkata",
                workingHours: { start: "09:00", end: "18:00" },
                expectedCharges: 350,
                availability: "available",
                serviceOffers: [],
                kycStatus: "approved",
                rating: 4.9,
                reviewsCount: 10,
            },
        };

        const Wrapper = () => (
            <Outlet
                context={{
                    profile: mockProfile,
                    setProfile: vi.fn(),
                    showToast: vi.fn(),
                }}
            />
        );

        render(
            <MemoryRouter initialEntries={["/provider/services"]}>
                <Routes>
                    <Route element={<Wrapper />}>
                        <Route path="/provider/services" element={<ServicesSkillsPage />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );

        await waitFor(() => {
            expect(screen.getByText("Legacy Trade (Historical / Inactive)")).toBeInTheDocument();
        });

        // Switch to active Admin-managed category and verify active service appears as selectable skill
        const select = screen.getByRole("combobox");
        fireEvent.change(select, { target: { value: "Solar & Inverter" } });
        expect(screen.getByText("Inverter Setup")).toBeInTheDocument();
    });

    it("accepts dynamic Admin-created categories in providerProfessionalSchema", () => {
        const result = providerProfessionalSchema.safeParse({
            mainCategory: "Solar & Inverter",
            additionalCategories: ["Electrician"],
            skills: ["Inverter Setup"],
            yearsExperience: 4,
            serviceArea: "Salt Lake, Kolkata",
            workingStart: "09:00",
            workingEnd: "18:00",
            expectedCharges: 300,
            availability: "available",
        });

        expect(result.success).toBe(true);
    });
});
