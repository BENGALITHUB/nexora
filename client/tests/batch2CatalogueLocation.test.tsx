// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../src/context/ThemeContext";
import * as customerApi from "../src/features/customer/customerApi";
import { CustomerHeader } from "../src/components/customer/CustomerHeader";
import { ExploreServicesPage } from "../src/pages/customer/ExploreServicesPage";
import { SavedAddressesPage } from "../src/pages/customer/SavedAddressesPage";
import { LocationManagerPanel } from "../src/components/customer/LocationManagerPanel";

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

function RouteProbe() {
    const location = useLocation();
    return (
        <div data-testid="requests-route-probe">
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
        description: "Wiring, MCB, and inverter work.",
        startingPrice: 350,
        active: true,
        subcategories: ["Inverter & Battery Setup"],
        questions: [
            {
                id: "q-elec-supply",
                prompt: "What type of electrical supply is installed?",
                type: "select",
                options: ["Single-phase residential", "Three-phase commercial"],
                required: true,
            },
            {
                id: "q-elec-trip",
                prompt: "Is there currently a complete power trip or sparks?",
                type: "boolean",
                required: true,
            },
        ],
        subcategoryDetails: [
            {
                id: "sub-elec-inverter",
                name: "Inverter & Battery Setup",
                slug: "inverter-battery-setup",
                description: "Single and dual battery inverter installation.",
                active: true,
                services: [
                    {
                        id: "svc-elec-inverter-install",
                        name: "Home Inverter & Tubular Battery Installation",
                        slug: "home-inverter-installation",
                        description: "Mount inverter and test auto-changeover.",
                        basePrice: 550,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["inverter", "battery"],
                    },
                ],
            },
        ],
    },
    {
        id: "cat-general-labour",
        name: "General Helper / Labour",
        slug: "general-labour",
        icon: "Users",
        description: "Shifting and physical helpers.",
        startingPrice: 500,
        active: true,
        subcategories: ["House Shifting & Heavy Luggage Handling"],
        questions: [],
        subcategoryDetails: [
            {
                id: "sub-labour-shifting",
                name: "House Shifting & Heavy Luggage Handling",
                slug: "house-shifting-handling",
                description: "Luggage & furniture moving support.",
                active: true,
                services: [
                    {
                        id: "svc-labour-shift-helper",
                        name: "Half-Day Shifting & Heavy Lifting Helper",
                        slug: "half-day-shifting-helper",
                        description: "Trained helper for heavy moving.",
                        basePrice: 500,
                        estimatedDuration: "4 hours",
                        active: true,
                        keywords: ["shifting", "helper"],
                    },
                ],
            },
        ],
    },
];

const sampleRegions: customerApi.ServiceLocationRegion[] = [
    {
        id: "loc-coochbehar",
        name: "Cooch Behar Sadar",
        state: "West Bengal",
        pincodes: ["736101", "736170"],
        primaryPinCode: "736101",
        label: "Cooch Behar Sadar (736101)",
        serviceRadiusKm: 15,
        coordinates: { lat: 26.3242, lng: 89.451 },
    },
    {
        id: "loc-dinhata",
        name: "Dinhata",
        state: "West Bengal",
        pincodes: ["736135"],
        primaryPinCode: "736135",
        label: "Dinhata (736135)",
        serviceRadiusKm: 12,
        coordinates: { lat: 26.1336, lng: 89.4694 },
    },
];

describe("Batch 2: Service Catalogue Navigation & 5-Method Location Management", () => {
    it("drills down from category to subcategory to service, shows configured questions, and performs keyword search", async () => {
        vi.spyOn(customerApi, "getServiceCategories").mockResolvedValue(sampleCategories);
        const searchSpy = vi
            .spyOn(customerApi, "searchServiceCatalogue")
            .mockResolvedValue({
                query: "inverter",
                categories: [sampleCategories[0]],
                services: [
                    {
                        id: "svc-elec-inverter-install",
                        name: "Home Inverter & Tubular Battery Installation",
                        slug: "home-inverter-installation",
                        description: "Mount inverter and test auto-changeover.",
                        basePrice: 550,
                        estimatedDuration: "60 mins",
                        categoryId: "cat-electrician",
                        categoryName: "Electrician",
                        categorySlug: "electrician",
                        categoryIcon: "Zap",
                        subcategoryId: "sub-elec-inverter",
                        subcategoryName: "Inverter & Battery Setup",
                        subcategorySlug: "inverter-battery-setup",
                        questions: sampleCategories[0].questions,
                    },
                ],
            });

        render(
            <MemoryRouter initialEntries={["/customer/services"]}>
                <Routes>
                    <Route path="/customer/services" element={<ExploreServicesPage />} />
                    <Route path="/customer/requests" element={<RouteProbe />} />
                </Routes>
            </MemoryRouter>
        );

        expect(await screen.findByRole("heading", { name: "Electrician" })).toBeInTheDocument();
        expect(
            screen.getByRole("heading", { name: "General Helper / Labour" })
        ).toBeInTheDocument();

        // Category WITHOUT questions hides questions panel
        const subButtons = screen.getAllByRole("button", { name: /View Subcategories/i });
        fireEvent.click(subButtons[1]);
        expect(await screen.findByText("House Shifting & Heavy Luggage Handling")).toBeInTheDocument();
        expect(screen.queryByTestId("category-questions-panel")).not.toBeInTheDocument();

        // Switch to Electrician -> shows subcategories + configured questions
        fireEvent.click(screen.getByRole("button", { name: "Electrician" }));
        expect(await screen.findByText("Inverter & Battery Setup")).toBeInTheDocument();
        expect(screen.getByTestId("category-questions-panel")).toBeInTheDocument();
        expect(
            screen.getByText(/What type of electrical supply is installed\?/i)
        ).toBeInTheDocument();

        // Drill into Subcategory -> Individual Service -> Service Detail
        fireEvent.click(screen.getByRole("button", { name: /View Services/i }));
        expect(
            await screen.findByText("Home Inverter & Tubular Battery Installation")
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /View Service$/i }));
        expect(await screen.findByText(/₹550/)).toBeInTheDocument();
        expect(screen.getByTestId("category-questions-panel")).toBeInTheDocument();

        // Keyword search calls backend catalogue search
        fireEvent.change(screen.getByLabelText(/Search service catalogue/i), {
            target: { value: "inverter" },
        });
        await waitFor(() => expect(searchSpy).toHaveBeenCalledWith("inverter"));
        expect(
            await screen.findByText(/Matching Services for/i)
        ).toBeInTheDocument();

        // Navigate from Service Detail to /customer/requests
        fireEvent.click(screen.getByRole("button", { name: /Request This Service/i }));
        expect(await screen.findByTestId("requests-route-probe")).toHaveTextContent(
            "/customer/requests?cat=Electrician&sub=Inverter+%26+Battery+Setup&service=Home+Inverter+%26+Tubular+Battery+Installation"
        );
    });

    it("supports GPS (with permission denial), Search, PIN, Map Pin (with Maps failure fallback), Manual entry, and unsupported notices", async () => {
        const onApply = vi.fn();

        const getCurrentPosition = vi
            .fn()
            .mockImplementationOnce((_success, errCb) =>
                errCb({ code: 1, message: "User denied Geolocation" })
            )
            .mockImplementationOnce((successCb) =>
                successCb({
                    coords: { latitude: 26.1336, longitude: 89.4694 },
                })
            );

        Object.defineProperty(window.navigator, "geolocation", {
            configurable: true,
            value: { getCurrentPosition },
        });

        const resolveSpy = vi
            .spyOn(customerApi, "resolveCustomerLocation")
            .mockImplementation(async (payload) => {
                if (payload.mode === "gps") {
                    return {
                        mode: "gps",
                        supported: true,
                        label: "Dinhata (736135)",
                        addressLine: "Dinhata Service Zone",
                        area: "Dinhata",
                        city: "Dinhata",
                        state: "West Bengal",
                        pinCode: "736135",
                        latitude: 26.1336,
                        longitude: 89.4694,
                        matchedRegion: sampleRegions[1],
                        nearestSupported: null,
                        mapsConfigured: false,
                        mapsUnavailable: false,
                        supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                        message: "Service available in Dinhata (736135).",
                    };
                }
                if (payload.mode === "map" && payload.latitude === 22.5726) {
                    return {
                        mode: "map",
                        supported: false,
                        label: "Pin (22.5726, 88.3639)",
                        addressLine: "",
                        area: "",
                        city: "",
                        state: "",
                        pinCode: "",
                        latitude: 22.5726,
                        longitude: 88.3639,
                        matchedRegion: null,
                        nearestSupported: {
                            name: "Dinhata",
                            label: "Dinhata (736135)",
                            distanceKm: 412,
                        },
                        mapsConfigured: false,
                        mapsUnavailable: true,
                        supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                        message: "Your selected location is outside our supported service areas.",
                    };
                }
                return {
                    mode: payload.mode,
                    supported: true,
                    label: "Cooch Behar Sadar (736101)",
                    addressLine: payload.addressLine || "Suniti Road",
                    area: payload.area || "Sadar",
                    city: payload.city || "Cooch Behar Sadar",
                    state: payload.state || "West Bengal",
                    pinCode: payload.pinCode || "736101",
                    latitude: 26.3242,
                    longitude: 89.451,
                    matchedRegion: sampleRegions[0],
                    nearestSupported: null,
                    mapsConfigured: false,
                    mapsUnavailable: false,
                    supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                    message: "Location verified in Cooch Behar Sadar (736101).",
                };
            });

        vi.spyOn(customerApi, "searchSupportedLocations")
            .mockResolvedValueOnce({
                query: "Kolkata",
                supported: false,
                results: [],
                supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                message: 'NEXORA services are currently not available in "Kolkata".',
            })
            .mockResolvedValueOnce({
                query: "Dinhata",
                supported: true,
                results: [sampleRegions[1]],
                supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                message: "1 supported service area found.",
            });

        vi.spyOn(customerApi, "checkPinCodeAvailability")
            .mockResolvedValueOnce({
                mode: "pin",
                supported: false,
                label: "PIN 700001",
                addressLine: "",
                area: "",
                city: "",
                state: "",
                pinCode: "700001",
                latitude: null,
                longitude: null,
                matchedRegion: null,
                nearestSupported: null,
                mapsConfigured: false,
                mapsUnavailable: false,
                supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                message: "NEXORA service is not yet available for PIN code 700001.",
            })
            .mockResolvedValueOnce({
                mode: "pin",
                supported: true,
                label: "Cooch Behar Sadar (736101)",
                addressLine: "",
                area: "Cooch Behar Sadar",
                city: "Cooch Behar Sadar",
                state: "West Bengal",
                pinCode: "736101",
                latitude: 26.3242,
                longitude: 89.451,
                matchedRegion: sampleRegions[0],
                nearestSupported: null,
                mapsConfigured: false,
                mapsUnavailable: false,
                supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
                message: "Service is available in Cooch Behar Sadar (736101).",
            });

        render(
            <LocationManagerPanel
                locations={sampleRegions}
                onApplyLocation={onApply}
            />
        );

        // 1a. GPS permission denied
        fireEvent.click(screen.getByRole("button", { name: /Use Current GPS Location/i }));
        expect(await screen.findByText(/GPS permission was denied/i)).toBeInTheDocument();

        // 1b. GPS success
        fireEvent.click(screen.getByRole("button", { name: /Use Current GPS Location/i }));
        expect(await screen.findByText("Dinhata (736135)")).toBeInTheDocument();
        expect(resolveSpy).toHaveBeenCalledWith(
            expect.objectContaining({ mode: "gps", latitude: 26.1336 })
        );

        // 2. Search (unsupported vs supported)
        fireEvent.click(screen.getByRole("tab", { name: /Search/i }));
        const searchBox = screen.getByLabelText(/Search city, town, or PIN code/i);
        fireEvent.change(searchBox, { target: { value: "Kolkata" } });
        fireEvent.click(screen.getByRole("button", { name: "Search" }));
        expect(await screen.findByTestId("unsupported-search-alert")).toHaveTextContent(
            /Kolkata/i
        );

        fireEvent.change(searchBox, { target: { value: "Dinhata" } });
        fireEvent.click(screen.getByRole("button", { name: "Search" }));
        expect(await screen.findByText(/Dinhata, West Bengal/i)).toBeInTheDocument();

        // 3. PIN code (unsupported vs supported)
        fireEvent.click(screen.getByRole("tab", { name: /PIN Code/i }));
        const pinBox = screen.getByLabelText(/Enter 6-digit PIN code/i);
        fireEvent.change(pinBox, { target: { value: "700001" } });
        fireEvent.click(screen.getByRole("button", { name: /Check PIN/i }));
        expect(await screen.findByTestId("unsupported-location-alert")).toHaveTextContent(
            /PIN 700001/i
        );

        fireEvent.change(pinBox, { target: { value: "736101" } });
        fireEvent.click(screen.getByRole("button", { name: /Check PIN/i }));
        expect(await screen.findByText("Cooch Behar Sadar (736101)")).toBeInTheDocument();

        // 4. Map Pin + Maps failure fallback + unsupported coordinates
        fireEvent.click(screen.getByRole("tab", { name: /Map Pin/i }));
        expect(screen.getByTestId("maps-failure-notice")).toBeInTheDocument();
        expect(screen.getByTestId("map-pin-canvas")).toBeInTheDocument();

        fireEvent.change(screen.getByLabelText(/Latitude/i), { target: { value: "22.5726" } });
        fireEvent.change(screen.getByLabelText(/Longitude/i), { target: { value: "88.3639" } });
        fireEvent.click(screen.getByRole("button", { name: /Drop Pin/i }));
        expect(await screen.findByTestId("unsupported-location-alert")).toHaveTextContent(
            /outside our supported service areas/i
        );

        // 5. Manual Address entry + Apply
        fireEvent.click(screen.getByRole("tab", { name: /Manual/i }));
        fireEvent.change(screen.getByLabelText(/Manual street address/i), {
            target: { value: "12 Suniti Road" },
        });
        fireEvent.change(screen.getByLabelText(/Manual town or city/i), {
            target: { value: "Cooch Behar Sadar" },
        });
        fireEvent.change(screen.getByLabelText(/Manual PIN code/i), {
            target: { value: "736101" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Verify Manual Address/i }));

        const applyBtn = await screen.findByRole("button", { name: /Apply This Location/i });
        fireEvent.click(applyBtn);
        expect(onApply).toHaveBeenCalledWith(
            expect.objectContaining({
                mode: "manual",
                supported: true,
                pinCode: "736101",
            })
        );
    });

    it("opens location selector modal from CustomerHeader and pre-fills coordinates on SavedAddressesPage", async () => {
        const customerProfile: customerApi.CustomerProfileData = {
            id: "CUST-LOC",
            fullName: "Arjun Sengupta",
            email: "arjun@example.com",
            mobile: "+919876543210",
            role: "customer",
            status: "active",
            profilePhoto: "",
            location: {
                address: "Station Road",
                city: "Cooch Behar Sadar",
                district: "Cooch Behar",
                state: "West Bengal",
                pinCode: "736101",
            },
            stats: { totalBookings: 0, activeBookings: 0, completedServices: 0, pendingRequests: 0 },
        };

        const onSelectLocation = vi.fn();
        vi.spyOn(customerApi, "checkPinCodeAvailability").mockResolvedValue({
            mode: "pin",
            supported: true,
            label: "Dinhata (736135)",
            addressLine: "Main Road",
            area: "Dinhata",
            city: "Dinhata",
            state: "West Bengal",
            pinCode: "736135",
            latitude: 26.1336,
            longitude: 89.4694,
            matchedRegion: sampleRegions[1],
            nearestSupported: null,
            mapsConfigured: false,
            mapsUnavailable: false,
            supportedAreasSummary: "Cooch Behar Sadar, Dinhata",
            message: "Service is available in Dinhata (736135).",
        });
        vi.spyOn(customerApi, "getSavedAddresses").mockResolvedValue([]);
        const saveAddressSpy = vi
            .spyOn(customerApi, "saveAddress")
            .mockResolvedValue({
                id: "addr-1",
                addressId: "ADDR-1",
                label: "Home",
                addressLine: "Main Road, Dinhata",
                area: "Dinhata",
                city: "Dinhata",
                pinCode: "736135",
                state: "West Bengal",
                latitude: 26.1336,
                longitude: 89.4694,
                isDefault: true,
            });

        render(
            <ThemeProvider>
                <MemoryRouter initialEntries={["/customer/addresses"]}>
                    <CustomerHeader
                        profile={customerProfile}
                        notifications={[]}
                        locations={sampleRegions}
                        selectedLocation="Cooch Behar Sadar (736101)"
                        onSelectLocation={onSelectLocation}
                        searchQuery=""
                        onSearchChange={vi.fn()}
                        onOpenMobileMenu={vi.fn()}
                    />
                    <Routes>
                        <Route
                            element={
                                <Outlet
                                    context={{
                                        profile: customerProfile,
                                        locations: sampleRegions,
                                        showToast: vi.fn(),
                                    }}
                                />
                            }
                        >
                            <Route path="/customer/addresses" element={<SavedAddressesPage />} />
                        </Route>
                    </Routes>
                </MemoryRouter>
            </ThemeProvider>
        );

        // Open Header Location Pill -> LocationSelectorModal
        fireEvent.click(screen.getByRole("button", { name: /Cooch Behar Sadar \(736101\)/i }));
        fireEvent.click(screen.getByTestId("open-location-manager-btn"));
        expect(await screen.findByRole("dialog")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("tab", { name: /PIN Code/i }));
        fireEvent.change(screen.getByLabelText(/Enter 6-digit PIN code/i), {
            target: { value: "736135" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Check PIN/i }));
        fireEvent.click(await screen.findByRole("button", { name: /Apply This Location/i }));

        expect(onSelectLocation).toHaveBeenCalledWith(
            "Dinhata (736135)",
            expect.objectContaining({ pinCode: "736135", supported: true })
        );

        // Detect / Check Location pre-fills address modal and saves coordinates
        fireEvent.click(screen.getByRole("button", { name: /Detect \/ Check Location/i }));
        fireEvent.click(screen.getByRole("tab", { name: /PIN Code/i }));
        fireEvent.change(screen.getByLabelText(/Enter 6-digit PIN code/i), {
            target: { value: "736135" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Check PIN/i }));
        fireEvent.click(await screen.findByRole("button", { name: /Apply This Location/i }));

        fireEvent.change(screen.getByPlaceholderText(/E\.g\. Flat 3B/i), {
            target: { value: "Main Road, Dinhata" },
        });
        fireEvent.click(screen.getByRole("button", { name: /Save Address/i }));

        await waitFor(() =>
            expect(saveAddressSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    city: "Dinhata",
                    pinCode: "736135",
                    latitude: 26.1336,
                    longitude: 89.4694,
                })
            )
        );
    });
});
