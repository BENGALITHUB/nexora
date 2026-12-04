// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { OngoingEnquiriesPage } from "../src/pages/admin/OngoingEnquiriesPage";
import { OngoingEngagementsPage } from "../src/pages/admin/OngoingEngagementsPage";
import { PlatformPreferencesPage } from "../src/pages/admin/PlatformPreferencesPage";

const api = vi.hoisted(() => ({
    getAdminOngoingEnquiries: vi.fn(),
    getAdminOngoingEnquiryOverview: vi.fn(),
    getAdminOngoingEnquiryDetail: vi.fn(),
    getAdminEligibleOngoingProviders: vi.fn(),
    getAdminOngoingAttachmentAccess: vi.fn(),
    adminExtendOngoingEnquiry: vi.fn(),
    adminCancelOngoingEnquiry: vi.fn(),
    adminRepostOngoingEnquiry: vi.fn(),
    adminInviteProviderToOngoingEnquiry: vi.fn(),
    getAdminOngoingEngagements: vi.fn(),
    adminUpdateOngoingEngagementStatus: vi.fn(),
    getPlatformPreferences: vi.fn(),
    updatePlatformPreferences: vi.fn(),
}));

vi.mock("../src/features/admin/adminManagementApi", () => api);

const enquiry = {
    _id: "enquiry-doc-1",
    enquiryId: "ONQ-ADMIN-1",
    customerId: { _id: "customer-1", fullName: "Asha Customer" },
    categoryName: "Electrician",
    serviceName: "Weekly maintenance",
    description: "Maintain the office electrical systems weekly.",
    location: { address: "12 Station Road", locality: "Sadar", city: "Cooch Behar", pinCode: "736101" },
    frequency: "WEEKLY",
    durationType: "INDEFINITE",
    startDate: "2026-12-10",
    preferredDays: ["Monday"],
    preferredTimeWindow: "10:00–12:00",
    dispatchMode: "BROADCAST",
    status: "RESPONSES_RECEIVED",
    expiresAt: "2026-12-12T00:00:00.000Z",
    extensionCount: 0,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    invitedCount: 1,
    proposalCount: 1,
};

const overview = {
    totalEnquiries: 1,
    openEnquiries: 0,
    receivingProposals: 1,
    confirmedEngagements: 0,
    expiredEnquiries: 0,
    cancelledEnquiries: 0,
    noEligibleProviders: 0,
    totalProposalsReceived: 1,
};

const detail = {
    enquiry,
    responses: [{
        _id: "response-1",
        responseId: "RESP-1",
        providerId: { _id: "provider-1", fullName: "Bimal Provider" },
        status: "PROPOSAL_SUBMITTED",
        proposedRate: 800,
        pricingBasis: "PER_WEEK",
        proposedSchedule: "Mondays, 10am",
        termsAndConditions: "Parts billed separately.",
        createdAt: "2026-12-02T00:00:00.000Z",
    }],
    engagement: null,
    auditLogs: [],
    timeline: [{ type: "PROPOSAL_SUBMITTED", label: "Bimal Provider submitted a proposal", actor: "Bimal Provider", timestamp: "2026-12-02T00:00:00.000Z" }],
};

function renderAdminPage(page: "enquiries" | "engagements") {
    const showToast = vi.fn();
    render(<MemoryRouter initialEntries={[`/${page}`]}><Routes><Route element={<Outlet context={{ showToast }} />}>
        <Route path="/enquiries" element={<OngoingEnquiriesPage />} />
        <Route path="/engagements" element={<OngoingEngagementsPage />} />
    </Route></Routes></MemoryRouter>);
    return showToast;
}

function renderPreferencesPage() {
    const showToast = vi.fn();
    render(<MemoryRouter initialEntries={["/preferences"]}><Routes><Route element={<Outlet context={{ showToast }} />}>
        <Route path="/preferences" element={<PlatformPreferencesPage />} />
    </Route></Routes></MemoryRouter>);
}

beforeEach(() => {
    vi.clearAllMocks();
    api.getAdminOngoingEnquiries.mockResolvedValue({ items: [enquiry], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    api.getAdminOngoingEnquiryOverview.mockResolvedValue(overview);
    api.getAdminOngoingEnquiryDetail.mockResolvedValue(detail);
    api.getAdminEligibleOngoingProviders.mockResolvedValue([]);
    api.getAdminOngoingEngagements.mockResolvedValue({ items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } });
    api.getPlatformPreferences.mockResolvedValue({
        matching: { primaryRadiusKm: 5, secondaryRadiusKm: 10, providerTimeoutSeconds: 60, maxDispatchCandidates: 5, autoRetryDispatch: true, surgeMultiplier: 1.2 },
        commission: { standardCommissionPercent: 10, emergencySurchargePercent: 15, minimumPlatformFee: 50, settlementCycle: "weekly", instantPayoutFeePercent: 1.5 },
        cancellation: { freeCancellationWindowMinutes: 15, customerLateCancellationFee: 100, providerNoShowPenaltyFee: 200, autoCancelUnassignedMinutes: 30 },
        locations: { supportedDistricts: [] },
        notifications: { otpExpiryMinutes: 5, maxOtpAttempts: 5, resendCooldownSeconds: 60, smsSenderId: "NXORWB", emailAlertsEnabled: true, smsAlertsEnabled: true, operationalAlertsEnabled: true },
        passwordPolicy: { customerMinLength: 8, providerMinLength: 8, maxLength: 72, tempPasswordLength: 12, requireUppercase: true, requireNumber: true, requireSpecialChar: true, forceChangeOnFirstLogin: true },
        ongoingEnquiries: { enabled: true, defaultExpiryDays: 7, maxExtensions: 3 },
    });
    api.updatePlatformPreferences.mockResolvedValue({});
});

afterEach(cleanup);

it("renders database overview and enquiry rows, then sends status filters to the API", async () => {
    renderAdminPage("enquiries");
    expect(await screen.findByText("Ongoing Service Enquiries")).toBeInTheDocument();
    expect(await screen.findByText("Asha Customer")).toBeInTheDocument();
    expect(screen.getByText("Total enquiries").parentElement).toHaveTextContent("1");
    fireEvent.change(screen.getByLabelText("Enquiry status"), { target: { value: "RESPONSES_RECEIVED" } });
    await waitFor(() => expect(api.getAdminOngoingEnquiries).toHaveBeenLastCalledWith(expect.objectContaining({ status: "RESPONSES_RECEIVED" })));
});

it("shows proposal history read-only and requires a reason before confirming admin actions", async () => {
    renderAdminPage("enquiries");
    fireEvent.click(await screen.findByRole("button", { name: "Inspect" }));
    expect(await screen.findByText("Bimal Provider")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /select provider|select proposal/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Extend deadline" }));
    const submit = screen.getByRole("button", { name: "Confirm extend" });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: "Approved after customer contact" } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(api.adminExtendOngoingEnquiry).toHaveBeenCalledWith("ONQ-ADMIN-1", expect.objectContaining({ reason: "Approved after customer contact" })));
});

it("shows engagement agreement details without exposing price or term editing", async () => {
    api.getAdminOngoingEngagements.mockResolvedValue({
        items: [{
            _id: "engagement-doc-1",
            engagementId: "ONG-1",
            customerId: { fullName: "Asha Customer" },
            providerId: { fullName: "Bimal Provider" },
            serviceSnapshot: { serviceName: "Weekly maintenance", description: "Office maintenance" },
            agreedPrice: 800,
            pricingBasis: "PER_WEEK",
            agreedFrequency: "WEEKLY",
            recurringSchedule: { preferredDays: ["Monday"], preferredTimeWindow: "10:00–12:00" },
            startDate: "2026-12-10",
            status: "ACTIVE",
            statusHistory: [],
            createdAt: "2026-12-01T00:00:00.000Z",
        }],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    renderAdminPage("engagements");
    fireEvent.click(await screen.findByRole("button", { name: "Inspect" }));
    expect(screen.getByText("Agreed price:").parentElement).toHaveTextContent("800 / PER_WEEK");
    expect(screen.queryByRole("textbox", { name: /price/i })).not.toBeInTheDocument();
});

it("loads and persists ongoing enquiry preferences through the existing preferences API", async () => {
    renderPreferencesPage();
    fireEvent.click(await screen.findByRole("button", { name: "Ongoing Enquiries" }));
    const enabled = screen.getByRole("switch", { name: "Allow new ongoing enquiries" });
    expect(enabled).toHaveAttribute("aria-checked", "true");
    fireEvent.click(enabled);
    fireEvent.change(screen.getByLabelText("Default enquiry expiry (days)"), { target: { value: "14" } });
    fireEvent.change(screen.getByLabelText("Maximum deadline extensions"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Preferences" }));
    await waitFor(() => expect(api.updatePlatformPreferences).toHaveBeenCalledWith(expect.objectContaining({
        ongoingEnquiries: { enabled: false, defaultExpiryDays: 14, maxExtensions: 2 },
    })));
});
