// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as customerApi from "../src/features/customer/customerApi";
import { FindProfessionalsPage } from "../src/pages/customer/FindProfessionalsPage";
import { ProviderProfileDetailPage } from "../src/pages/customer/ProviderProfileDetailPage";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function LocationProbe() {
    const location = useLocation();
    return (
        <div data-testid="nav-probe">
            {`${location.pathname}${location.search}`}
        </div>
    );
}

const sampleCategories: customerApi.ServiceCategoryItem[] = [
    {
        id: "cat-electrician",
        name: "Electrician",
        slug: "electrician",
        icon: "Zap",
        description: "Wiring and MCB",
        startingPrice: 350,
        subcategories: ["MCB Diagnostic"],
    },
    {
        id: "cat-plumber",
        name: "Plumber",
        slug: "plumber",
        icon: "Droplets",
        description: "Pipeline repair",
        startingPrice: 300,
        subcategories: ["Pipe Leak"],
    },
];

const providerOne: customerApi.ServiceProfessionalItem = {
    id: "507f1f77bcf86cd799439011",
    fullName: "Subrata Karmakar",
    profilePhoto: "https://cdn.example.com/subrata.jpg",
    mainCategory: "Electrician",
    additionalCategories: ["AC Technician"],
    skills: ["Inverter Setup", "MCB Panel"],
    yearsExperience: 7,
    averageRating: 4.8,
    reviewCount: 12,
    completedJobsCount: 38,
    expectedCharges: 350,
    serviceArea: "Dinhata Ward 1-12",
    availability: "available",
    isAvailable: true,
    workingStart: "08:00",
    workingEnd: "20:00",
    kycVerified: true,
    distanceKm: 2.4,
    bio: "Licensed electrician specializing in residential backup power.",
};

const providerTwo: customerApi.ServiceProfessionalItem = {
    id: "507f1f77bcf86cd799439022",
    fullName: "Ratan Biswas",
    profilePhoto: "",
    mainCategory: "Plumber",
    additionalCategories: [],
    skills: ["CPVC Leak Repair"],
    yearsExperience: 4,
    averageRating: 4.2,
    reviewCount: 4,
    completedJobsCount: 11,
    expectedCharges: 450,
    serviceArea: "Cooch Behar Sadar",
    availability: "unavailable",
    isAvailable: false,
    kycVerified: true,
    distanceKm: 18.5,
};

describe("Batch 3: Verified Provider Discovery & Detailed Profile Page", () => {
    it("displays verified eligible provider attributes, applies all 6 filters, paginates, and supports navigation actions", async () => {
        vi.spyOn(customerApi, "getServiceCategories").mockResolvedValue(sampleCategories);

        const proSpy = vi
            .spyOn(customerApi, "getServiceProfessionals")
            .mockImplementation(async (filter) => {
                if (filter?.page === 2) {
                    return {
                        items: [providerTwo],
                        pagination: {
                            page: 2,
                            limit: 9,
                            total: 10,
                            totalPages: 2,
                            hasNextPage: false,
                            hasPrevPage: true,
                        },
                    };
                }
                return {
                    items: [providerOne],
                    pagination: {
                        page: 1,
                        limit: 9,
                        total: 10,
                        totalPages: 2,
                        hasNextPage: true,
                        hasPrevPage: false,
                    },
                };
            });

        const customerProfile: customerApi.CustomerProfileData = {
            id: "CUST-1",
            fullName: "Anirban Dutta",
            email: "anirban@example.com",
            mobile: "+919000000001",
            role: "customer",
            status: "active",
            profilePhoto: "",
            location: {
                address: "Station Road",
                city: "Dinhata",
                district: "Cooch Behar",
                state: "West Bengal",
                pinCode: "736135",
            },
            stats: { totalBookings: 0, activeBookings: 0, completedServices: 0, pendingRequests: 0 },
        };

        render(
            <MemoryRouter initialEntries={["/customer/professionals"]}>
                <Routes>
                    <Route
                        element={
                            <Outlet
                                context={{
                                    profile: customerProfile,
                                    selectedLocation: "Dinhata (736135)",
                                }}
                            />
                        }
                    >
                        <Route path="/customer/professionals" element={<FindProfessionalsPage />} />
                    </Route>
                    <Route
                        path="/customer/professionals/:providerId"
                        element={<LocationProbe />}
                    />
                    <Route path="/customer/requests" element={<LocationProbe />} />
                </Routes>
            </MemoryRouter>
        );

        // Card renders all required fields cleanly
        expect(await screen.findByText("Subrata Karmakar")).toBeInTheDocument();
        expect(screen.getByText("Verified")).toBeInTheDocument();
        expect(screen.getByText("4.8")).toBeInTheDocument();
        expect(screen.getByText("2.4 km away")).toBeInTheDocument();
        expect(screen.getByText("7 yrs experience")).toBeInTheDocument();
        expect(screen.getByText("Available")).toBeInTheDocument();
        expect(screen.getByText("₹350")).toBeInTheDocument();

        const viewLink = screen.getByRole("link", { name: /View Profile/i });
        expect(viewLink).toHaveAttribute(
            "href",
            "/customer/professionals/507f1f77bcf86cd799439011?location=Dinhata+%28736135%29&city=Dinhata&pinCode=736135"
        );
        const reqLink = screen.getByRole("link", { name: /Request Service/i });
        expect(reqLink).toHaveAttribute(
            "href",
            "/customer/requests?cat=Electrician&service=Electrician+Visit+%E2%80%94+Subrata+Karmakar&providerId=507f1f77bcf86cd799439011"
        );

        // Exercise all 6 filter controls
        fireEvent.change(screen.getByLabelText("Service Type"), {
            target: { value: "Electrician" },
        });
        fireEvent.change(screen.getByLabelText("Distance"), {
            target: { value: "10" },
        });
        fireEvent.change(screen.getByLabelText("Minimum Rating"), {
            target: { value: "4.5" },
        });
        fireEvent.change(screen.getByLabelText("Experience"), {
            target: { value: "5" },
        });
        fireEvent.change(screen.getByLabelText("Availability"), {
            target: { value: "available" },
        });
        fireEvent.change(screen.getByLabelText("Max Base Charge"), {
            target: { value: "500" },
        });

        await waitFor(() =>
            expect(proSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    serviceType: "Electrician",
                    maxDistanceKm: 10,
                    minRating: 4.5,
                    minExperience: 5,
                    availability: "available",
                    maxPrice: 500,
                    location: "Dinhata (736135)",
                    city: "Dinhata",
                    pinCode: "736135",
                    page: 1,
                })
            )
        );

        // Paginate Next -> Page 2
        fireEvent.click(screen.getByRole("button", { name: /Next/i }));
        expect(await screen.findByText("Ratan Biswas")).toBeInTheDocument();
        expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

        // Click View Profile navigates to dedicated Provider Profile Detail route
        fireEvent.click(screen.getByRole("link", { name: /View Profile/i }));
        expect(await screen.findByTestId("nav-probe")).toHaveTextContent(
            "/customer/professionals/507f1f77bcf86cd799439022"
        );
    });

    it("renders dedicated ProviderProfileDetailPage with skills, service area, experience, completed jobs, reviews, and retry state", async () => {
        const detailSpy = vi
            .spyOn(customerApi, "getServiceProfessionalById")
            .mockRejectedValueOnce(new Error("Provider service unavailable"))
            .mockResolvedValueOnce({
                ...providerOne,
                joinedAt: "2026-08-01T10:00:00.000Z",
                location: {
                    city: "Dinhata",
                    district: "Cooch Behar",
                    state: "West Bengal",
                    pinCode: "736135",
                },
                reviews: [
                    {
                        id: "rev-1",
                        reviewId: "REV-1001",
                        bookingId: "BK-501",
                        customerName: "Poulomi Sen",
                        serviceName: "Inverter Setup",
                        rating: 5,
                        comment: "Quick diagnosis and very neat wiring.",
                        verifiedBooking: true,
                        providerReply: "Thank you for choosing NEXORA!",
                        date: "2026-11-28T10:00:00.000Z",
                    },
                ],
            });

        render(
            <MemoryRouter
                initialEntries={["/customer/professionals/507f1f77bcf86cd799439011?pinCode=736135"]}
            >
                <Routes>
                    <Route
                        path="/customer/professionals/:providerId"
                        element={<ProviderProfileDetailPage />}
                    />
                    <Route path="/customer/requests" element={<LocationProbe />} />
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByText("Provider service unavailable")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Retry/i }));

        expect(await screen.findByRole("heading", { name: "Subrata Karmakar" })).toBeInTheDocument();
        expect(screen.getByText(/KYC Verified/i)).toBeInTheDocument();
        expect(screen.getByText("38")).toBeInTheDocument();
        expect(screen.getByText("7 yrs")).toBeInTheDocument();
        expect(screen.getAllByText("Inverter Setup").length).toBeGreaterThanOrEqual(2);
        expect(screen.getByText("MCB Panel")).toBeInTheDocument();
        expect(screen.getAllByText(/Dinhata Ward 1-12/).length).toBeGreaterThanOrEqual(2);
        expect(screen.getByText("Poulomi Sen")).toBeInTheDocument();
        expect(screen.getByText(/Quick diagnosis and very neat wiring\./)).toBeInTheDocument();
        expect(screen.getByText(/Thank you for choosing NEXORA!/)).toBeInTheDocument();
        expect(detailSpy).toHaveBeenCalledTimes(2);

        fireEvent.click(screen.getByRole("link", { name: /Request Service/i }));
        expect(await screen.findByTestId("nav-probe")).toHaveTextContent(
            "/customer/requests?cat=Electrician&service=Electrician+Visit+%E2%80%94+Subrata+Karmakar&providerId=507f1f77bcf86cd799439011"
        );
    });
});
