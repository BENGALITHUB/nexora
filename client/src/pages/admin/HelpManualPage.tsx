import React, { useState, useMemo } from "react";
import {
    Search,
    BookOpen,
    Users,
    FileCheck2,
    UserCheck,
    FolderKanban,
    CalendarCheck,
    CreditCard,
    HardHat,
    AlertTriangle,
    Bell,
    Settings,
    HelpCircle,
    ChevronDown,
    ChevronRight,
    ExternalLink,
    Shield,
    Terminal,
} from "lucide-react";
import { Link } from "react-router-dom";

interface ManualSection {
    id: string;
    title: string;
    category: "providers" | "bookings" | "finance" | "support" | "governance";
    icon: React.ElementType;
    summary: string;
    description: string;
    steps: string[];
    importantNotes?: string[];
    quickLink?: { text: string; path: string };
}

interface FaqItem {
    id: string;
    question: string;
    category: string;
    answer: string;
}

export const HelpManualPage: React.FC = () => {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedCategory, setSelectedCategory] = useState<string>("all");
    const [expandedSection, setExpandedSection] = useState<string | null>("kyc");
    const [expandedFaq, setExpandedFaq] = useState<string | null>("faq-1");

    const manualSections: ManualSection[] = [
        {
            id: "providers",
            title: "Provider Management & Onboarding",
            category: "providers",
            icon: Users,
            summary: "Onboard, inspect credentials, monitor performance, and manage lifecycle states of local service professionals.",
            description:
                "NEXORA connects verified local technicians (electricians, plumbers, carpenters, painters, helpers) with nearby household and commercial requests. Admins oversee quality standards, monitor service ratings, and handle provider account flags.",
            steps: [
                "Navigate to 'Providers' from the sidebar navigation.",
                "Review new applicants under the 'Pending Review' tab. Inspect years of experience, trade skill tags, and uploaded certificates.",
                "Examine active provider availability status: verify working hours (e.g., 08:00 AM - 08:00 PM) and operational service radius.",
                "To suspend an account for safety or quality infractions, open the provider drawer, select 'Account Status', change to 'Suspended', and document the reason for the audit ledger.",
            ],
            importantNotes: [
                "Only providers with Verified KYC can be dispatched for live customer bookings.",
                "Providers falling below a 3.5-star rating are automatically flagged for quality re-assessment.",
            ],
            quickLink: { text: "Manage Providers", path: "/admin/providers" },
        },
        {
            id: "kyc",
            title: "KYC Verification & Document Protocols",
            category: "providers",
            icon: FileCheck2,
            summary: "Review Aadhaar, trade licenses, permits, and registered bank accounts for automated IMPS disbursement.",
            description:
                "Every service professional must undergo two-tier identity and skill verification before receiving customer leads. Admins inspect government photo IDs and professional certificates.",
            steps: [
                "Open 'KYC Verification' desk to view all unverified documents queue.",
                "Verify Aadhaar / Voter ID name matches the provider's registered legal full name.",
                "For technical categories (Electrician, AC Technician), verify electrical wireman permits or ITI trade certificates.",
                "Check Bank Account Name and IFSC code to prevent disbursement failures.",
                "Click 'Approve Document' to grant live status, or 'Reject Document' with an itemized reason (sent immediately to the provider via SMS and email).",
            ],
            importantNotes: [
                "Never approve blurry, cropped, or expired government identification documents.",
                "All approval and rejection events are permanently signed and logged in Audit Logs.",
            ],
            quickLink: { text: "Open KYC Desk", path: "/admin/kyc" },
        },
        {
            id: "customers",
            title: "Customer Management & Ledgers",
            category: "support",
            icon: UserCheck,
            summary: "Oversee registered households, booking histories, address books, and dispute records.",
            description:
                "Customers request services via web or mobile portals. Admins monitor user authenticity, assist with account access issues, and review lifetime booking volumes.",
            steps: [
                "Navigate to 'Customers' to view all registered consumer accounts.",
                "Search by mobile number, name, or customer ID to view their booking history ledger.",
                "Inspect saved addresses and geographical coordinates in Cooch Behar or surrounding subdivisions.",
                "Review lifetime dispute frequency and active service requests.",
            ],
            importantNotes: [
                "Customers with multiple unexcused late cancellations can be placed on prepaid-only mode.",
            ],
            quickLink: { text: "View Customer Accounts", path: "/admin/customers" },
        },
        {
            id: "catalog",
            title: "Service Catalogue & Rate Architecture",
            category: "governance",
            icon: FolderKanban,
            summary: "Configure service hierarchies, standard labor rates, emergency tags, and diagnostic fees.",
            description:
                "Manage the core service matrix across all 7 local trades: Electricians, Plumbers, Carpenters, AC Technicians, Painters, Cleaning, and General Labour.",
            steps: [
                "Open 'Categories' to inspect existing trade groups and micro-services.",
                "Edit standard base rates, hourly estimates, and minimum inspection fees.",
                "Toggle emergency service flags (e.g. Inverter Short Circuit, Pipe Burst) for priority dispatching.",
                "Set prerequisite skills and specialized tools required for each job type.",
            ],
            importantNotes: [
                "Rate changes immediately propagate to the customer booking wizard.",
            ],
            quickLink: { text: "Inspect Service Catalogue", path: "/admin/categories" },
        },
        {
            id: "bookings",
            title: "Bookings & Algorithmic Dispatch",
            category: "bookings",
            icon: CalendarCheck,
            summary: "Monitor active bookings, dispatch cascades, OTP verification, and manual staff overrides.",
            description:
                "Track requests through the complete service pipeline: REQUESTED → MATCHED → EN_ROUTE → IN_PROGRESS → COMPLETED. Intervene when automated dispatch encounters edge-case delays.",
            steps: [
                "Visit 'Bookings' to review active, scheduled, and completed jobs.",
                "Use the 'Urgency' filter to isolate emergency dispatches requiring immediate attention.",
                "If no nearby provider accepts within the timeout, trigger 'Manual Dispatch Override' to allocate an available verified professional.",
                "Ensure job start and job completion are authenticated via the customer's 4-digit service PIN.",
            ],
            importantNotes: [
                "Emergency requests bypass standard scheduled queues and alert all providers within a 5 km radius.",
            ],
            quickLink: { text: "View Live Bookings", path: "/admin/bookings" },
        },
        {
            id: "payments",
            title: "Payments, Escrow & Settlements",
            category: "finance",
            icon: CreditCard,
            summary: "Supervise prepaid escrow balances, commission deductions, and automated IMPS provider payouts.",
            description:
                "NEXORA retains a standard 10% platform commission from gross ticket values. Net proceeds are accumulated and disbursed according to the platform settlement schedule.",
            steps: [
                "Review 'Settlements' to view pending balances and upcoming IMPS disbursement batches.",
                "Inspect itemized booking deductions: Gross Amount - Platform Commission = Provider Net.",
                "Verify batch disbursement ledgers before initiating weekly bank transfers.",
                "Process authorized customer refunds for unassigned cancellations or mediated complaints.",
            ],
            importantNotes: [
                "Commission rates can be tuned under 'Platform Preferences' and take effect on future accepted offers.",
            ],
            quickLink: { text: "Manage Settlements", path: "/admin/settlements" },
        },
        {
            id: "manpower",
            title: "Bulk Manpower & Industrial Crews",
            category: "bookings",
            icon: HardHat,
            summary: "Manage corporate and site requirements for construction labor, loading helpers, and multi-day crews.",
            description:
                "NEXORA handles bulk labor contracts for construction, commercial warehousing, agricultural logistics, and event setup in North Bengal.",
            steps: [
                "Navigate to 'Manpower' to review incoming group workforce requisitions.",
                "Assign designated site supervisors to coordinate attendance and safety equipment compliance.",
                "Track daily check-ins and overtime labor calculations.",
                "Generate consolidated GST tax invoices for commercial enterprise clients.",
            ],
            importantNotes: [
                "Group requirements require 24 hours advance notice unless marked as emergency flood/damage recovery.",
            ],
            quickLink: { text: "Open Manpower Desk", path: "/admin/manpower" },
        },
        {
            id: "complaints",
            title: "Complaints & Dispute Mediation",
            category: "support",
            icon: AlertTriangle,
            summary: "Resolve customer grievances, review uploaded job evidence, and apply compensation or penalties.",
            description:
                "Customer and provider conflicts are investigated through structured mediation, photo proof inspection, and timestamped audit logs.",
            steps: [
                "Open 'Complaints' to inspect new customer escalation tickets.",
                "Review job description, customer notes, provider replies, and uploaded before/after photos.",
                "Contact both parties if necessary using verified recorded communication channels.",
                "Authorize full or partial refunds, or apply a provider penalty fee in accordance with Platform Preferences.",
            ],
            importantNotes: [
                "High-priority safety complaints require admin initial response within 60 minutes.",
            ],
            quickLink: { text: "Resolve Complaints", path: "/admin/complaints" },
        },
        {
            id: "notifications",
            title: "Notifications & System Alerts",
            category: "support",
            icon: Bell,
            summary: "Monitor system broadcasts, transactional SMS deliveries, and emergency service alerts.",
            description:
                "Supervise automated transactional communications dispatched across SMS, email, and mobile push channels.",
            steps: [
                "Check 'Notifications' from the top header bell or the dedicated module.",
                "Review transactional SMS delivery statuses via the NXORWB telecom header.",
                "Broadcast regional weather alerts or operational notices to active service professionals.",
            ],
            quickLink: { text: "View Notifications", path: "/admin/notifications" },
        },
        {
            id: "settings",
            title: "Platform Settings & Governance",
            category: "governance",
            icon: Settings,
            summary: "Configure matching radii, commission models, cancellation fees, operational locations, and audit trails.",
            description:
                "Central control panel for economic rules, geographic territory expansion, security parameters, and tamper-evident audit trails.",
            steps: [
                "Navigate to 'Platform Preferences' from the profile dropdown or settings menu.",
                "Adjust search radius thresholds, timeout windows, and surge multipliers.",
                "Update standard commission percentage and settlement disbursement schedules.",
                "Enable or pause operational districts (Cooch Behar Sadar, Dinhata, Tufanganj, Mathabhanga, Mekhliganj, Haldibari).",
                "Inspect 'Audit Logs' to review cryptographic records of all administrative actions.",
            ],
            importantNotes: [
                "Every preference modification automatically generates a permanent entry in the Audit Log.",
            ],
            quickLink: { text: "Edit Preferences", path: "/admin/preferences" },
        },
    ];

    const faqs: FaqItem[] = [
        {
            id: "faq-1",
            question: "How do I approve or reject a provider's KYC submission?",
            category: "KYC & Providers",
            answer:
                "Navigate to the 'KYC' page from the sidebar. Inspect the uploaded Aadhaar/Voter ID card and trade permit. Ensure the name matches the registered profile and the photo is clear. Click 'Approve' to activate the professional or 'Reject' with specific remarks so they can re-upload.",
        },
        {
            id: "faq-2",
            question: "What should I do if a customer reports that a provider did not show up?",
            category: "Bookings & Support",
            answer:
                "Open 'Bookings', find the booking ID, and verify the provider's status. If the provider failed to arrive after confirming, cancel the job with reason 'PROVIDER_NO_SHOW'. The customer receives an immediate 100% refund, and the system automatically levies the configured provider penalty fee on the provider's next payout.",
        },
        {
            id: "faq-3",
            question: "How does the emergency dispatch matching algorithm prioritize technicians?",
            category: "Matching & Dispatch",
            answer:
                "Emergency requests (e.g. electrical short circuits, water leaks) calculate radial proximity within the Primary Radius (default 5 km), prioritize providers with high average ratings (>4.5 stars) and lowest active jobs, and notify candidates simultaneously with a 60-second acceptance timer.",
        },
        {
            id: "faq-4",
            question: "How is platform commission calculated and when can it be updated?",
            category: "Finance",
            answer:
                "Platform commission is calculated as a percentage of the gross booking price (default 10%). You can update this rate under 'Platform Preferences' > 'Commission & Economics'. Any rate change takes effect on subsequent bookings and is recorded in Admin Audit Logs.",
        },
        {
            id: "faq-5",
            question: "How do I add a new subdivision or postal PIN code to NEXORA coverage?",
            category: "Locations",
            answer:
                "Go to 'Platform Preferences' > 'Supported Locations'. Use the 'Expand to New Sub-District' form at the bottom, enter the zone name, serviced 6-digit PIN codes (comma-separated), and the service radius. Click 'Add Territory' and then 'Save Preferences'.",
        },
        {
            id: "faq-6",
            question: "How are provider bank settlements disbursed?",
            category: "Finance",
            answer:
                "Settlements run on the schedule configured in Platform Preferences (default: weekly batches every Tuesday and Friday). Accumulated net earnings for verified completed jobs are grouped and transferred via IMPS directly to the provider's verified bank account.",
        },
        {
            id: "faq-7",
            question: "Where can I see which administrator made changes to platform settings?",
            category: "Governance",
            answer:
                "Open 'Audit Logs' (/admin/audit). Every administrative modification—including KYC approvals, preference updates, manual dispatches, and refunds—is logged with timestamp, admin email, IP address, and changed parameters.",
        },
    ];

    // Filtered Sections
    const filteredSections = useMemo(() => {
        return manualSections.filter((section) => {
            const matchesCategory =
                selectedCategory === "all" || section.category === selectedCategory;
            const matchesQuery =
                !searchQuery.trim() ||
                section.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                section.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
                section.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                section.steps.some((step) =>
                    step.toLowerCase().includes(searchQuery.toLowerCase())
                );
            return matchesCategory && matchesQuery;
        });
    }, [searchQuery, selectedCategory]);

    // Filtered FAQs
    const filteredFaqs = useMemo(() => {
        return faqs.filter((faq) => {
            if (!searchQuery.trim()) return true;
            const q = searchQuery.toLowerCase();
            return (
                faq.question.toLowerCase().includes(q) ||
                faq.answer.toLowerCase().includes(q) ||
                faq.category.toLowerCase().includes(q)
            );
        });
    }, [searchQuery]);

    return (
        <div className="space-y-6">
            {/* Header Hero */}
            <div className="relative">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-2 -bottom-4 top-4 rounded-3xl bg-gradient-to-b from-[#EDE2C4]/85 via-[#F6EFE0]/55 to-transparent dark:from-[#E2B94B]/22 dark:via-[#1D2430]/55 dark:to-transparent blur-xl"
                />
                <div className="p-6 md:p-8 rounded-2xl border border-[#E5E0D3] dark:border-[#243044] ring-1 ring-[#1C1B18]/[0.03] dark:ring-white/[0.04] bg-gradient-to-br from-white via-[#FAF8F4] to-[#F2EFE9] dark:from-[#162032] dark:via-[#192336] dark:to-[#0F1622] shadow-[0_6px_20px_-6px_rgba(28,27,24,0.08)] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.65)] relative overflow-hidden transition-all">
                <div className="relative z-10 max-w-3xl space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>NEXORA Standard Operating Procedures</span>
                    </div>

                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC] leading-tight">
                        Operations &amp; Governance Manual
                    </h1>
                    <p className="text-xs md:text-sm text-[#6B675E] dark:text-[#94A3B8] leading-relaxed">
                        Comprehensive guide to administrative workflows, provider onboarding protocols,
                        KYC standards, emergency matching algorithms, and financial dispute mediation.
                    </p>

                    {/* Search Bar */}
                    <div className="relative max-w-xl pt-2">
                        <Search className="w-4 h-4 absolute left-3.5 top-5 text-[#8C877E] dark:text-[#94A3B8]" />
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search operations, KYC guidelines, dispute protocols, or FAQs..."
                            className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] text-xs md:text-sm text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#8C877E] shadow-2xs focus:border-[#C6A56B] focus:outline-hidden"
                        />
                    </div>
                </div>

                    <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-[#FAF1DA] dark:bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none"></div>
                </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                    { id: "all", label: "All Operations" },
                    { id: "providers", label: "Providers & KYC" },
                    { id: "bookings", label: "Bookings & Dispatch" },
                    { id: "finance", label: "Finance & Settlements" },
                    { id: "support", label: "Customer & Support" },
                    { id: "governance", label: "Settings & Governance" },
                ].map((cat) => (
                    <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                            selectedCategory === cat.id
                                ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] shadow-2xs"
                                : "border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-[#6B675E] dark:text-[#94A3B8] hover:bg-[#F2EFE9] dark:hover:bg-[#1C273A]"
                        }`}
                    >
                        {cat.label}
                    </button>
                ))}
            </div>

            {/* Operations Guide Grid / Accordion */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="font-bold tracking-tight text-base text-[#1C1B18] dark:text-[#F8FAFC] tabular-nums">
                        Operational Modules &amp; SOPs ({filteredSections.length})
                    </h2>
                    <span className="text-xs text-[#8C877E] dark:text-[#94A3B8]">
                        Click any module to inspect step-by-step procedures
                    </span>
                </div>

                {filteredSections.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] text-center space-y-2">
                        <HelpCircle className="w-8 h-8 text-[#8C877E] mx-auto" />
                        <h3 className="font-bold text-sm text-[#1C1B18] dark:text-[#F8FAFC]">
                            No manual procedures match "{searchQuery}"
                        </h3>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Try clearing your search keyword or switching categories
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {filteredSections.map((sec) => {
                            const IconComponent = sec.icon;
                            const isExpanded = expandedSection === sec.id;

                            return (
                                <div
                                    key={sec.id}
                                    className="rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs overflow-hidden transition-all"
                                >
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setExpandedSection(isExpanded ? null : sec.id)
                                        }
                                        className="w-full p-4 md:p-5 text-left flex items-start sm:items-center justify-between gap-4 hover:bg-[#FAF8F4] dark:hover:bg-[#1C273A]/50 transition-colors"
                                    >
                                        <div className="flex items-start sm:items-center gap-3.5">
                                            <div className="p-2.5 rounded-xl bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/35 shrink-0">
                                                <IconComponent className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold tracking-tight text-sm md:text-base text-[#1C1B18] dark:text-[#F8FAFC]">
                                                    {sec.title}
                                                </h3>
                                                <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5 line-clamp-1">
                                                    {sec.summary}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            {sec.quickLink && (
                                                <Link
                                                    to={sec.quickLink.path}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#0B111A] text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#C6A56B] transition-colors"
                                                >
                                                    <span>{sec.quickLink.text}</span>
                                                    <ExternalLink className="w-3 h-3 text-[#8C877E] dark:text-[#94A3B8]" />
                                                </Link>
                                            )}
                                            {isExpanded ? (
                                                <ChevronDown className="w-5 h-5 text-[#8C877E] dark:text-[#94A3B8]" />
                                            ) : (
                                                <ChevronRight className="w-5 h-5 text-[#8C877E] dark:text-[#94A3B8]" />
                                            )}
                                        </div>
                                    </button>

                                    {isExpanded && (
                                        <div className="px-5 pb-5 pt-1 border-t border-[#EAE6DC] dark:border-[#1E293B] space-y-4 animate-in fade-in duration-150 text-xs">
                                            <p className="text-[#6B675E] dark:text-[#94A3B8] leading-relaxed pt-3">
                                                {sec.description}
                                            </p>

                                            <div>
                                                <h4 className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] uppercase tracking-wider text-[11px] mb-2">
                                                    Standard Operating Steps
                                                </h4>
                                                <ol className="space-y-2 list-decimal list-inside text-[#6B675E] dark:text-[#94A3B8]">
                                                    {sec.steps.map((step, idx) => (
                                                        <li key={idx} className="leading-relaxed">
                                                            <span className="font-medium text-[#1C1B18] dark:text-[#F8FAFC]">
                                                                {step}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ol>
                                            </div>

                                            {sec.importantNotes && sec.importantNotes.length > 0 && (
                                                <div className="p-3.5 rounded-xl bg-[#FAF1DA]/70 dark:bg-[#0B111A] border border-[#EDE0C2] dark:border-[#D4AF37]/35 space-y-1.5">
                                                    <div className="font-bold text-[11px] text-[#9E7F46] dark:text-[#E2B94B] flex items-center gap-1.5">
                                                        <Shield className="w-3.5 h-3.5" />
                                                        <span>Mandatory Compliance Note</span>
                                                    </div>
                                                    {sec.importantNotes.map((note, idx) => (
                                                        <p
                                                            key={idx}
                                                            className="text-[11px] text-[#6B675E] dark:text-[#94A3B8]"
                                                        >
                                                            • {note}
                                                        </p>
                                                    ))}
                                                </div>
                                            )}

                                            {sec.quickLink && (
                                                <div className="pt-2 flex justify-end">
                                                    <Link
                                                        to={sec.quickLink.path}
                                                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7F46] hover:text-[#1C1B18] dark:text-[#E2B94B] transition-colors"
                                                    >
                                                        <span>Open {sec.title} Workspace</span>
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                    </Link>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Frequently Asked Questions (FAQ) Section */}
            <div className="p-6 md:p-8 rounded-2xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] shadow-2xs space-y-6">
                <div className="flex items-center gap-2 border-b border-[#EAE6DC] dark:border-[#1E293B] pb-4">
                    <HelpCircle className="w-5 h-5 text-[#B69348]" />
                    <div>
                        <h2 className="font-bold tracking-tight text-base md:text-lg text-[#1C1B18] dark:text-[#F8FAFC]">
                            Frequently Asked Operational Questions (FAQ)
                        </h2>
                        <p className="text-xs text-[#6B675E] dark:text-[#94A3B8]">
                            Direct answers to common administrative questions, edge cases, and policy decisions
                        </p>
                    </div>
                </div>

                <div className="space-y-3">
                    {filteredFaqs.map((faq) => {
                        const isExpanded = expandedFaq === faq.id;
                        return (
                            <div
                                key={faq.id}
                                className="rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#0B111A] transition-colors"
                            >
                                <button
                                    type="button"
                                    onClick={() => setExpandedFaq(isExpanded ? null : faq.id)}
                                    className="w-full p-4 text-left flex items-center justify-between gap-3 text-xs md:text-sm font-semibold text-[#1C1B18] dark:text-[#F8FAFC]"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF1DA] dark:bg-[#D4AF37]/20 text-[#9E7F46] dark:text-[#E2B94B]">
                                            {faq.category}
                                        </span>
                                        <span>{faq.question}</span>
                                    </div>
                                    {isExpanded ? (
                                        <ChevronDown className="w-4 h-4 text-[#8C877E] dark:text-[#94A3B8] shrink-0" />
                                    ) : (
                                        <ChevronRight className="w-4 h-4 text-[#8C877E] dark:text-[#94A3B8] shrink-0" />
                                    )}
                                </button>

                                {isExpanded && (
                                    <div className="px-4 pb-4 pt-2 border-t border-[#EAE6DC] dark:border-[#1E293B] text-xs text-[#6B675E] dark:text-[#94A3B8] leading-relaxed animate-in fade-in duration-150">
                                        {faq.answer}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Quick Operational Assistance Card */}
            <div className="p-5 rounded-2xl border border-[#EDE0C2] dark:border-[#D4AF37]/35 bg-gradient-to-r from-[#C6A56B]/10 to-transparent dark:from-[#D4AF37]/15 dark:to-transparent flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                    <div className="font-bold text-[#1C1B18] dark:text-[#F8FAFC] flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-[#B69348]" />
                        <span>System Architecture &amp; Developer Escalations</span>
                    </div>
                    <p className="text-[#6B675E] dark:text-[#94A3B8]">
                        For gateway outages, SMS DLT deliverability failures, or MongoDB Atlas connectivity drops,
                        refer to the platform environment runbooks.
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <Link
                        to="/admin/audit"
                        className="px-3.5 py-2 rounded-xl border border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] font-semibold text-xs text-[#1C1B18] dark:text-[#F8FAFC] hover:border-[#C6A56B] transition-colors"
                    >
                        Audit Ledger
                    </Link>
                    <Link
                        to="/admin/preferences"
                        className="px-4 py-2 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] text-white dark:text-[#0B111A] font-semibold text-xs shadow-2xs transition-colors"
                    >
                        Adjust System Rules
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default HelpManualPage;
