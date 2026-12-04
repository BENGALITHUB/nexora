/**
 * PROJECT NEXORA — Modern Indian Service & Manpower Marketplace
 * Mock Data Store for Admin Panel Visual Frontend
 *
 * Strict separation: This data is for visual presentation and local UI interactions only.
 * No real backend, database, or production API operations are performed.
 */

export interface NavSection {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    id: string;
    name: string;
    path: string;
    icon: string;
    badge?: string;
}

export const ADMIN_NAVIGATION: NavSection[] = [
    {
        title: "Main",
        items: [
            {
                id: "overview",
                name: "Overview",
                path: "/admin/overview",
                icon: "LayoutDashboard",
            },
            {
                id: "customers",
                name: "Customers",
                path: "/admin/customers",
                icon: "Users",
            },
            {
                id: "providers",
                name: "Service Providers",
                path: "/admin/providers",
                icon: "HardHat",
            },
            {
                id: "kyc",
                name: "KYC Verification",
                path: "/admin/kyc",
                icon: "ShieldCheck",
            },
            {
                id: "categories",
                name: "Service Catalogue",
                path: "/admin/categories",
                icon: "Layers",
            },
        ],
    },
    {
        title: "Operations",
        items: [
            {
                id: "requests",
                name: "Service Requests",
                path: "/admin/requests",
                icon: "Inbox",
            },
            {
                id: "matching",
                name: "Provider Matching",
                path: "/admin/matching",
                icon: "Radar",
            },
            {
                id: "bookings",
                name: "Bookings",
                path: "/admin/bookings",
                icon: "CalendarCheck",
            },
            {
                id: "manpower",
                name: "Manpower Requirements",
                path: "/admin/manpower",
                icon: "Briefcase",
            },
        ],
    },
    {
        title: "Finance",
        items: [
            {
                id: "payments",
                name: "Payments & Transactions",
                path: "/admin/payments",
                icon: "CreditCard",
            },
            {
                id: "settlements",
                name: "Commission & Settlements",
                path: "/admin/settlements",
                icon: "BadgeIndianRupee",
            },
        ],
    },
    {
        title: "Engagement",
        items: [
            {
                id: "ongoing-enquiries",
                name: "Ongoing Service Enquiries",
                path: "/admin/ongoing-enquiries",
                icon: "CalendarCheck",
            },
            {
                id: "ongoing-engagements",
                name: "Ongoing Engagements",
                path: "/admin/ongoing-engagements",
                icon: "Briefcase",
            },
            {
                id: "reviews",
                name: "Reviews & Ratings",
                path: "/admin/reviews",
                icon: "Star",
            },
            {
                id: "complaints",
                name: "Complaints & Support",
                path: "/admin/complaints",
                icon: "LifeBuoy",
            },
            {
                id: "notifications",
                name: "Notifications",
                path: "/admin/notifications",
                icon: "Bell",
            },
        ],
    },
    {
        title: "Platform",
        items: [
            {
                id: "locations",
                name: "Locations & Areas",
                path: "/admin/locations",
                icon: "MapPin",
            },
            {
                id: "reports",
                name: "Reports & Analytics",
                path: "/admin/reports",
                icon: "BarChart3",
            },
            {
                id: "settings",
                name: "System Settings",
                path: "/admin/settings",
                icon: "Settings",
            },
            {
                id: "admins",
                name: "Admin Users & Roles",
                path: "/admin/admins",
                icon: "UserCheck",
            },
            {
                id: "preferences",
                name: "Platform Preferences",
                path: "/admin/preferences",
                icon: "Sliders",
            },
            {
                id: "terms-conditions",
                name: "Terms & Conditions",
                path: "/admin/terms-conditions",
                icon: "FileText",
            },
            {
                id: "privacy-policy",
                name: "Privacy Policy",
                path: "/admin/privacy-policy",
                icon: "Shield",
            },
            {
                id: "profile",
                name: "Admin Profile",
                path: "/admin/profile",
                icon: "User",
            },
            {
                id: "manual",
                name: "Operations Manual",
                path: "/admin/manual",
                icon: "HelpCircle",
            },
            {
                id: "audit",
                name: "Audit Logs",
                path: "/admin/audit",
                icon: "ScrollText",
            },
        ],
    },
];

/* -------------------------------------------------------------------------- */
/*                                1. OVERVIEW                                 */
/* -------------------------------------------------------------------------- */

export const overviewStats = [
    {
        id: "cust",
        title: "Total Customers",
        value: "1,842",
        change: "+12% this month",
        isPositive: true,
        icon: "Users",
        sub: "Registered users",
    },
    {
        id: "prv",
        title: "Total Service Providers",
        value: "380",
        change: "+24 new",
        isPositive: true,
        icon: "HardHat",
        sub: "Verified & active pool",
    },
    {
        id: "act_prv",
        title: "Active Providers Online",
        value: "142",
        change: "84% availability",
        isPositive: true,
        icon: "Radio",
        sub: "Ready for instant dispatch",
    },
    {
        id: "kyc",
        title: "Pending KYC Applications",
        value: "14",
        change: "5 priority checks",
        isPositive: false,
        icon: "ShieldAlert",
        sub: "Awaiting doc approval",
    },
    {
        id: "tot_bk",
        title: "Total Bookings",
        value: "4,920",
        change: "+18.4% MoM",
        isPositive: true,
        icon: "CalendarCheck",
        sub: "Cumulative jobs",
    },
    {
        id: "comp_bk",
        title: "Completed Bookings",
        value: "4,680",
        change: "95.1% completion rate",
        isPositive: true,
        icon: "CheckCircle2",
        sub: "Successfully settled",
    },
    {
        id: "rev",
        title: "Gross Revenue (GMV)",
        value: "₹24,80,500",
        change: "+14.2% MoM",
        isPositive: true,
        icon: "BadgeIndianRupee",
        sub: "Total transaction value",
    },
    {
        id: "comm",
        title: "Platform Commission",
        value: "₹2,48,050",
        change: "10% standard rate",
        isPositive: true,
        icon: "TrendingUp",
        sub: "Net platform margin",
    },
    {
        id: "manpower",
        title: "Pending Manpower Req.",
        value: "4",
        change: "34 workers needed",
        isPositive: false,
        icon: "Briefcase",
        sub: "Bulk labour requests",
    },
    {
        id: "comp",
        title: "Open Support Complaints",
        value: "3",
        change: "Avg response 18m",
        isPositive: true,
        icon: "LifeBuoy",
        sub: "Under active resolution",
    },
];

export const bookingTrendsData = [
    { day: "Mon", bookings: 42, revenue: 21000 },
    { day: "Tue", bookings: 58, revenue: 32000 },
    { day: "Wed", bookings: 65, revenue: 38500 },
    { day: "Thu", bookings: 54, revenue: 29000 },
    { day: "Fri", bookings: 78, revenue: 45000 },
    { day: "Sat", bookings: 92, revenue: 58000 },
    { day: "Sun", bookings: 88, revenue: 52000 },
];

export const categoryDistributionData = [
    { name: "Electrician", count: 1420, percent: 30, color: "#101F30" },
    { name: "Plumber", count: 1140, percent: 24, color: "#C6A56B" },
    { name: "AC Technician", count: 850, percent: 18, color: "#697B76" },
    { name: "Carpenter", count: 620, percent: 13, color: "#E0C797" },
    { name: "Home Cleaning", count: 480, percent: 10, color: "#182C43" },
    { name: "Painter & Others", count: 240, percent: 5, color: "#83918D" },
];

export const locationAvailabilityData = [
    { area: "Dinhata Town (Ward 1-16)", providers: 64, activeRate: "92%" },
    { area: "Cooch Behar Sadar", providers: 98, activeRate: "88%" },
    { area: "Tufanganj Municipality", providers: 42, activeRate: "85%" },
    { area: "Mathabhanga Town", providers: 36, activeRate: "80%" },
    { area: "Haldibari / Mekhliganj", providers: 28, activeRate: "75%" },
];

/* -------------------------------------------------------------------------- */
/*                                2. CUSTOMERS                                */
/* -------------------------------------------------------------------------- */

export const mockCustomers = [
    {
        id: "CUST-101",
        name: "Dr. Debabrata Roy",
        phone: "+91 98320 12450",
        email: "debabrata.roy@gmail.com",
        location: "Cooch Behar Bazar",
        joined: "12 Jan 2026",
        bookings: 14,
        spent: "₹12,450",
        status: "ACTIVE",
    },
    {
        id: "CUST-102",
        name: "Sunita Singha",
        phone: "+91 97331 44520",
        email: "sunita.singha@gmail.com",
        location: "Dinhata Ward 4",
        joined: "28 Jan 2026",
        bookings: 6,
        spent: "₹3,200",
        status: "ACTIVE",
    },
    {
        id: "CUST-103",
        name: "Amitava Chakraborty",
        phone: "+91 94340 78210",
        email: "amitava.c@outlook.com",
        location: "Babupara, Cooch Behar",
        joined: "04 Feb 2026",
        bookings: 22,
        spent: "₹24,800",
        status: "ACTIVE",
    },
    {
        id: "CUST-104",
        name: "Priya Saha",
        phone: "+91 89001 22340",
        email: "priya.saha@gmail.com",
        location: "Dinhata College Para",
        joined: "15 Feb 2026",
        bookings: 9,
        spent: "₹5,400",
        status: "ACTIVE",
    },
    {
        id: "CUST-105",
        name: "Alok Guha",
        phone: "+91 96472 90110",
        email: "alok.guha@gmail.com",
        location: "Gunjabari, Cooch Behar",
        joined: "01 Mar 2026",
        bookings: 3,
        spent: "₹1,450",
        status: "ACTIVE",
    },
    {
        id: "CUST-106",
        name: "Biman Adhikary",
        phone: "+91 81452 33901",
        email: "biman.adhikary@yahoo.com",
        location: "Bamanhat, Dinhata II",
        joined: "10 Mar 2026",
        bookings: 1,
        spent: "₹400",
        status: "SUSPENDED",
    },
];

/* -------------------------------------------------------------------------- */
/*                            3. SERVICE PROVIDERS                            */
/* -------------------------------------------------------------------------- */

export const mockProviders = [
    {
        id: "PRV-201",
        name: "Rajesh Karmakar",
        phone: "+91 98321 00412",
        category: "Electrician",
        location: "Dinhata Main Road",
        exp: "8 Yrs",
        rating: "4.9★ (342)",
        kyc: "VERIFIED",
        account: "ACTIVE",
        availability: "ONLINE",
        earned: "₹1,54,000",
    },
    {
        id: "PRV-202",
        name: "Pradip Barman",
        phone: "+91 97334 11890",
        category: "Plumber",
        location: "Cooch Behar Town",
        exp: "6 Yrs",
        rating: "4.8★ (280)",
        kyc: "VERIFIED",
        account: "ACTIVE",
        availability: "BUSY",
        earned: "₹1,26,000",
    },
    {
        id: "PRV-203",
        name: "Subrata Debnath",
        phone: "+91 94348 77201",
        category: "Carpenter",
        location: "Bamanhat Road",
        exp: "12 Yrs",
        rating: "4.9★ (195)",
        kyc: "VERIFIED",
        account: "ACTIVE",
        availability: "ONLINE",
        earned: "₹98,400",
    },
    {
        id: "PRV-204",
        name: "Anup Paul",
        phone: "+91 89004 55102",
        category: "AC Technician",
        location: "Dinhata Station Road",
        exp: "5 Yrs",
        rating: "4.7★ (142)",
        kyc: "VERIFIED",
        account: "ACTIVE",
        availability: "ONLINE",
        earned: "₹84,200",
    },
    {
        id: "PRV-205",
        name: "Tapas Das",
        phone: "+91 96470 33214",
        category: "Painter",
        location: "New Town, Cooch Behar",
        exp: "9 Yrs",
        rating: "4.8★ (160)",
        kyc: "PENDING",
        account: "PENDING",
        availability: "OFFLINE",
        earned: "₹14,500",
    },
    {
        id: "PRV-206",
        name: "Nirmal Roy",
        phone: "+91 81450 99820",
        category: "General Helper / Labour",
        location: "Dinhata Hat",
        exp: "4 Yrs",
        rating: "4.9★ (210)",
        kyc: "VERIFIED",
        account: "ACTIVE",
        availability: "ONLINE",
        earned: "₹72,000",
    },
];

/* -------------------------------------------------------------------------- */
/*                             4. KYC VERIFICATION                            */
/* -------------------------------------------------------------------------- */

export const mockKYCApplications = [
    {
        id: "KYC-501",
        providerName: "Tapas Das",
        category: "Painter",
        docType: "Aadhaar Card + Trade Cert",
        docNumber: "XXXX-XXXX-8921",
        submitted: "18 Nov 2026",
        status: "PENDING",
        location: "Cooch Behar",
        phone: "+91 96470 33214",
    },
    {
        id: "KYC-502",
        providerName: "Suman Mahato",
        category: "Electrician",
        docType: "Aadhaar + ITI Electrical License",
        docNumber: "XXXX-XXXX-4102",
        submitted: "19 Nov 2026",
        status: "PENDING",
        location: "Dinhata",
        phone: "+91 97330 88214",
    },
    {
        id: "KYC-503",
        providerName: "Manojit Sarkar",
        category: "Plumber",
        docType: "Voter ID + Bank Passbook",
        docNumber: "WB/04/XXXXX",
        submitted: "19 Nov 2026",
        status: "UNDER_REVIEW",
        location: "Tufanganj",
        phone: "+91 94341 66201",
    },
    {
        id: "KYC-504",
        providerName: "Bikash Chanda",
        category: "Carpenter",
        docType: "Aadhaar Card",
        docNumber: "XXXX-XXXX-7140",
        submitted: "15 Nov 2026",
        status: "REJECTED",
        reason: "Blurry document photograph, name mismatch",
        location: "Mathabhanga",
        phone: "+91 89002 44109",
    },
    {
        id: "KYC-505",
        providerName: "Rajesh Karmakar",
        category: "Electrician",
        docType: "Aadhaar + Govt Wireman Permit",
        docNumber: "XXXX-XXXX-1029",
        submitted: "10 Jan 2026",
        status: "VERIFIED",
        location: "Dinhata",
        phone: "+91 98321 00412",
    },
];

/* -------------------------------------------------------------------------- */
/*                            5. SERVICE CATALOGUE                            */
/* -------------------------------------------------------------------------- */

export const mockCategories = [
    {
        id: "cat-1",
        name: "Electrician",
        icon: "Zap",
        servicesCount: 18,
        basePrice: "₹150",
        desc: "Fan installation, wiring repair, MCB trip, switches, inverter setup",
        active: true,
        order: 1,
    },
    {
        id: "cat-2",
        name: "Plumber",
        icon: "Droplets",
        servicesCount: 14,
        basePrice: "₹150",
        desc: "Tap & shower repair, washbasin fitting, water motor, pipe leakage",
        active: true,
        order: 2,
    },
    {
        id: "cat-3",
        name: "Carpenter",
        icon: "Hammer",
        servicesCount: 16,
        basePrice: "₹200",
        desc: "Door lock, bed repair, wardrobe hinge, modular kitchen fitting, woodwork",
        active: true,
        order: 3,
    },
    {
        id: "cat-4",
        name: "AC Technician",
        icon: "Wind",
        servicesCount: 10,
        basePrice: "₹350",
        desc: "Split/Window AC servicing, gas charging, cooling problem, installation",
        active: true,
        order: 4,
    },
    {
        id: "cat-5",
        name: "Home Cleaning",
        icon: "Sparkles",
        servicesCount: 12,
        basePrice: "₹400",
        desc: "Full home deep cleaning, bathroom sanitization, sofa cleaning",
        active: true,
        order: 5,
    },
    {
        id: "cat-6",
        name: "Painter",
        icon: "Paintbrush",
        servicesCount: 8,
        basePrice: "₹500",
        desc: "Interior & exterior wall painting, waterproof coating, touch-up putty",
        active: true,
        order: 6,
    },
    {
        id: "cat-7",
        name: "General Helper / Labour",
        icon: "Truck",
        servicesCount: 6,
        basePrice: "₹350",
        desc: "Loading & unloading, house shifting assistance, garden & farm work",
        active: true,
        order: 7,
    },
];

/* -------------------------------------------------------------------------- */
/*                            6. SERVICE REQUESTS                             */
/* -------------------------------------------------------------------------- */

export const mockServiceRequests = [
    {
        id: "REQ-701",
        customer: "Dr. Debabrata Roy",
        category: "Electrician",
        service: "Emergency Inverter Line Trip",
        location: "Cooch Behar Sadar",
        date: "Today, 10:30 AM",
        urgency: "EMERGENCY",
        matchingStatus: "MATCHED",
        assignedProvider: "Rajesh Karmakar",
    },
    {
        id: "REQ-702",
        customer: "Sunita Singha",
        category: "AC Technician",
        service: "AC Foam Jet Deep Servicing",
        location: "Dinhata Ward 4",
        date: "Today, 11:00 AM",
        urgency: "STANDARD",
        matchingStatus: "MATCHING",
        assignedProvider: "Seeking Nearby...",
    },
    {
        id: "REQ-703",
        customer: "Amitava Chakraborty",
        category: "Plumber",
        service: "Concealed Bathroom Leak Repair",
        location: "Babupara, Cooch Behar",
        date: "Today, 02:00 PM",
        urgency: "STANDARD",
        matchingStatus: "OFFERED",
        assignedProvider: "Pradip Barman (Awaiting)",
    },
    {
        id: "REQ-704",
        customer: "Priya Saha",
        category: "Carpenter",
        service: "Wooden Door Hinge Replacement",
        location: "Dinhata College Para",
        date: "Tomorrow, 10:00 AM",
        urgency: "SCHEDULED",
        matchingStatus: "MATCHED",
        assignedProvider: "Subrata Debnath",
    },
    {
        id: "REQ-705",
        customer: "Anirban Sen",
        category: "Home Cleaning",
        service: "Full House Deep Cleaning",
        location: "Dinhata Town",
        date: "22 Nov, 09:00 AM",
        urgency: "SCHEDULED",
        matchingStatus: "PENDING",
        assignedProvider: "Unassigned",
    },
];

/* -------------------------------------------------------------------------- */
/*                            7. PROVIDER MATCHING                            */
/* -------------------------------------------------------------------------- */

export const matchingSettings = {
    radius1: "0–5 km (First Priority)",
    radius2: "5–10 km (Expanded Circle)",
    radius3: "10–20 km (Outer Perimeter)",
    batchSize: 3,
    responseWindow: 3, // minutes
    autoReassign: true,
};

export const activeMatchingFeeds = [
    {
        id: "FEED-01",
        request: "Emergency Inverter Line Trip",
        location: "Cooch Behar (2.1 km)",
        candidate: "Rajesh Karmakar",
        rating: "4.9★",
        responseLeft: "1m 20s",
        status: "ACCEPTED",
    },
    {
        id: "FEED-02",
        request: "AC Foam Jet Deep Servicing",
        location: "Dinhata Ward 4 (3.4 km)",
        candidate: "Anup Paul",
        rating: "4.7★",
        responseLeft: "2m 10s",
        status: "OFFER_SENT",
    },
    {
        id: "FEED-03",
        request: "Concealed Bathroom Leak Repair",
        location: "Babupara (1.8 km)",
        candidate: "Pradip Barman",
        rating: "4.8★",
        responseLeft: "0m 45s",
        status: "OFFER_SENT",
    },
];

/* -------------------------------------------------------------------------- */
/*                                8. BOOKINGS                                 */
/* -------------------------------------------------------------------------- */

export const BOOKING_STATUSES = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
    "CANCELLED",
] as const;

export const mockBookings = [
    {
        id: "BK-8901",
        customer: "Dr. Debabrata Roy",
        provider: "Rajesh Karmakar",
        service: "Inverter Line Repair",
        date: "20 Nov 2026",
        amount: "₹450",
        paymentStatus: "PAID (ONLINE)",
        bookingStatus: "RATING_COMPLETED",
        commission: "₹45",
        providerEarned: "₹405",
    },
    {
        id: "BK-8902",
        customer: "Sunita Singha",
        provider: "Anup Paul",
        service: "AC Foam Jet Servicing",
        date: "20 Nov 2026",
        amount: "₹650",
        paymentStatus: "PENDING (CASH)",
        bookingStatus: "SERVICE_STARTED",
        commission: "₹65",
        providerEarned: "₹585",
    },
    {
        id: "BK-8903",
        customer: "Amitava Chakraborty",
        provider: "Pradip Barman",
        service: "Bathroom Concealed Leakage",
        date: "20 Nov 2026",
        amount: "₹800",
        paymentStatus: "ESCROW HELD",
        bookingStatus: "PROVIDER_ARRIVED",
        commission: "₹80",
        providerEarned: "₹720",
    },
    {
        id: "BK-8904",
        customer: "Priya Saha",
        provider: "Subrata Debnath",
        service: "Wardrobe Hinge & Lock Fix",
        date: "19 Nov 2026",
        amount: "₹550",
        paymentStatus: "PAID (CASH)",
        bookingStatus: "PAYMENT_COMPLETED",
        commission: "₹55",
        providerEarned: "₹495",
    },
    {
        id: "BK-8905",
        customer: "Alok Guha",
        provider: "Tapas Das",
        service: "Living Room Touch-up Painting",
        date: "18 Nov 2026",
        amount: "₹1,800",
        paymentStatus: "PAID (ONLINE)",
        bookingStatus: "CUSTOMER_CONFIRMED",
        commission: "₹180",
        providerEarned: "₹1,620",
    },
    {
        id: "BK-8906",
        customer: "Biman Adhikary",
        provider: "None",
        service: "Water Motor Pump Rewind",
        date: "17 Nov 2026",
        amount: "₹700",
        paymentStatus: "REFUNDED",
        bookingStatus: "CANCELLED",
        commission: "₹0",
        providerEarned: "₹0",
    },
];

/* -------------------------------------------------------------------------- */
/*                          9. MANPOWER REQUIREMENTS                          */
/* -------------------------------------------------------------------------- */

export const mockManpowerRequirements = [
    {
        id: "MP-401",
        customer: "Singha Construction Corp",
        workType: "Masonry & Concrete Helpers",
        workersNeeded: 6,
        location: "Dinhata Hospital Bypass Road",
        date: "21 Nov – 25 Nov 2026",
        duration: "5 Days",
        budget: "₹18,000",
        status: "IN_PROGRESS",
        notes: "Daily wage ₹600/worker. 6 certified helpers dispatched.",
    },
    {
        id: "MP-402",
        customer: "Cooch Behar Agro Cold Storage",
        workType: "Warehouse Potato Sacks Loading",
        workersNeeded: 4,
        location: "Cooch Behar Industrial Area",
        date: "18 Nov 2026",
        duration: "1 Day (8 hrs)",
        budget: "₹6,400",
        status: "FULFILLED",
        notes: "Loading completed on schedule.",
    },
    {
        id: "MP-403",
        customer: "Bamanhat Tobacco Traders",
        workType: "Crop Sorting & Packaging Labour",
        workersNeeded: 10,
        location: "Bamanhat Market Yard",
        date: "24 Nov 2026",
        duration: "3 Days",
        budget: "₹22,500",
        status: "UNDER_REVIEW",
        notes: "Need 10 farm workers. Reviewing verified pool.",
    },
    {
        id: "MP-404",
        customer: "Dinhata Town Pandal Committee",
        workType: "Event Lighting & Setup Crew",
        workersNeeded: 4,
        location: "Dinhata Subhash Ground",
        date: "15 Nov 2026",
        duration: "2 Days",
        budget: "₹8,000",
        status: "FULFILLED",
        notes: "Delivered 2 electricians and 2 helpers.",
    },
];

/* -------------------------------------------------------------------------- */
/*                       10. PAYMENTS & TRANSACTIONS                          */
/* -------------------------------------------------------------------------- */

export const paymentSummaryCards = [
    {
        title: "Total Processed Volume",
        value: "₹24,80,500",
        change: "+14% MoM",
        icon: "BadgeIndianRupee",
    },
    {
        title: "Platform Commission (10%)",
        value: "₹2,48,050",
        change: "Direct platform revenue",
        icon: "TrendingUp",
    },
    {
        title: "Disbursed Provider Earnings",
        value: "₹21,80,200",
        change: "Paid to verified bank A/Cs",
        icon: "CheckCircle2",
    },
    {
        title: "Pending Settlement Pool",
        value: "₹52,250",
        change: "Scheduled for tonight",
        icon: "Clock",
    },
    {
        title: "Cash on Delivery (COD) Share",
        value: "42%",
        change: "Provider collected",
        icon: "Banknote",
    },
    {
        title: "Total Refunds Issued",
        value: "₹3,400",
        change: "3 cancellations",
        icon: "RotateCcw",
    },
];

export const mockTransactions = [
    {
        id: "TXN-901",
        bookingId: "BK-8901",
        customer: "Dr. Debabrata Roy",
        provider: "Rajesh Karmakar",
        method: "UPI / Online",
        amount: "₹450",
        commission: "₹45 (10%)",
        providerNet: "₹405",
        status: "SETTLED",
        date: "20 Nov 2026",
    },
    {
        id: "TXN-902",
        bookingId: "BK-8902",
        customer: "Sunita Singha",
        provider: "Anup Paul",
        method: "Cash on Service",
        amount: "₹650",
        commission: "₹65 (10%)",
        providerNet: "₹585",
        status: "PENDING_RECON",
        date: "20 Nov 2026",
    },
    {
        id: "TXN-903",
        bookingId: "BK-8903",
        customer: "Amitava Chakraborty",
        provider: "Pradip Barman",
        method: "Escrow Reserve",
        amount: "₹800",
        commission: "₹80 (10%)",
        providerNet: "₹720",
        status: "HELD",
        date: "20 Nov 2026",
    },
    {
        id: "TXN-904",
        bookingId: "BK-8904",
        customer: "Priya Saha",
        provider: "Subrata Debnath",
        method: "Cash on Service",
        amount: "₹550",
        commission: "₹55 (10%)",
        providerNet: "₹495",
        status: "SETTLED",
        date: "19 Nov 2026",
    },
    {
        id: "TXN-905",
        bookingId: "BK-8905",
        customer: "Alok Guha",
        provider: "Tapas Das",
        method: "UPI / Online",
        amount: "₹1,800",
        commission: "₹180 (10%)",
        providerNet: "₹1,620",
        status: "SETTLED",
        date: "18 Nov 2026",
    },
];

/* -------------------------------------------------------------------------- */
/*                       11. REVIEWS & RATINGS                                */
/* -------------------------------------------------------------------------- */

export const mockReviews = [
    {
        id: "REV-01",
        customer: "Dr. Debabrata Roy",
        provider: "Rajesh Karmakar",
        service: "Electrician",
        rating: 5,
        date: "20 Nov 2026",
        comment:
            "Excellent technician! Identified the burnt neutral line within 10 minutes and replaced the MCB safely. Highly recommended.",
        status: "APPROVED",
    },
    {
        id: "REV-02",
        customer: "Priya Saha",
        provider: "Subrata Debnath",
        service: "Carpenter",
        rating: 5,
        date: "19 Nov 2026",
        comment:
            "Fixed the antique wardrobe door perfectly. Brought his own tools and cleaned up after work.",
        status: "APPROVED",
    },
    {
        id: "REV-03",
        customer: "Sunita Singha",
        provider: "Anup Paul",
        service: "AC Technician",
        rating: 4,
        date: "16 Nov 2026",
        comment:
            "Good cooling restored after foam jet cleaning. Arrived 15 minutes late but called beforehand.",
        status: "APPROVED",
    },
    {
        id: "REV-04",
        customer: "Alok Guha",
        provider: "Tapas Das",
        service: "Painter",
        rating: 5,
        date: "14 Nov 2026",
        comment:
            "Very polite painter. Finish quality is smooth without any patches on the wall.",
        status: "APPROVED",
    },
];

/* -------------------------------------------------------------------------- */
/*                       12. COMPLAINTS & SUPPORT                             */
/* -------------------------------------------------------------------------- */

export const mockComplaints = [
    {
        id: "CMP-301",
        customer: "Biman Adhikary",
        provider: "Unassigned",
        bookingId: "BK-8906",
        type: "Refund Request",
        priority: "HIGH",
        date: "17 Nov 2026",
        status: "RESOLVED",
        notes: "Automatic full refund of ₹700 processed via original UPI account.",
    },
    {
        id: "CMP-302",
        customer: "Sunita Singha",
        provider: "Anup Paul",
        bookingId: "BK-8902",
        type: "Delay In Arrival",
        priority: "MEDIUM",
        date: "20 Nov 2026",
        status: "UNDER_REVIEW",
        notes: "Provider explained waterlogging near bridge. Client was contacted.",
    },
    {
        id: "CMP-303",
        customer: "Kabir Hossain",
        provider: "Pradip Barman",
        bookingId: "BK-8850",
        type: "Overcharge Dispute",
        priority: "HIGH",
        date: "18 Nov 2026",
        status: "OPEN",
        notes: "Client claimed ₹150 extra charged for tap seal. Verifying receipt.",
    },
];

/* -------------------------------------------------------------------------- */
/*                       13. NOTIFICATION CENTRE                              */
/* -------------------------------------------------------------------------- */

export const mockNotifications = [
    {
        id: "NOTIF-01",
        recipient: "All Providers in Dinhata",
        type: "SYSTEM_BROADCAST",
        title: "Heavy Rain Warning: Surge Compensation Active",
        time: "15m ago",
        status: "DELIVERED",
        read: true,
    },
    {
        id: "NOTIF-02",
        recipient: "Admin Dispatch Desk",
        type: "NEW_REQUEST",
        title: "Emergency Electrical Service Booked (BK-8901)",
        time: "45m ago",
        status: "ACKNOWLEDGED",
        read: true,
    },
    {
        id: "NOTIF-03",
        recipient: "Provider Rajesh Karmakar",
        type: "BOOKING_DISPATCH",
        title: "New Customer Booking Assigned: Cooch Behar Sadar",
        time: "1h ago",
        status: "DELIVERED",
        read: true,
    },
    {
        id: "NOTIF-04",
        recipient: "Admin Verification Desk",
        type: "KYC_ALERT",
        title: "New Provider KYC Uploaded: Tapas Das (Painter)",
        time: "2h ago",
        status: "PENDING_ACTION",
        read: false,
    },
];

/* -------------------------------------------------------------------------- */
/*                       14. LOCATIONS & SERVICE AREAS                        */
/* -------------------------------------------------------------------------- */

export const mockLocations = [
    {
        id: "LOC-01",
        name: "Dinhata Town (Subdivision HQ)",
        pinCode: "736135",
        active: true,
        providersCount: 64,
        activeBookings: 18,
        demandLevel: "HIGH",
    },
    {
        id: "LOC-02",
        name: "Cooch Behar Municipality",
        pinCode: "736101",
        active: true,
        providersCount: 98,
        activeBookings: 24,
        demandLevel: "VERY_HIGH",
    },
    {
        id: "LOC-03",
        name: "Bamanhat & Dinhata II",
        pinCode: "736168",
        active: true,
        providersCount: 28,
        activeBookings: 6,
        demandLevel: "MODERATE",
    },
    {
        id: "LOC-04",
        name: "Tufanganj Town",
        pinCode: "736159",
        active: true,
        providersCount: 42,
        activeBookings: 11,
        demandLevel: "HIGH",
    },
    {
        id: "LOC-05",
        name: "Mathabhanga Town",
        pinCode: "736146",
        active: true,
        providersCount: 36,
        activeBookings: 8,
        demandLevel: "MODERATE",
    },
    {
        id: "LOC-06",
        name: "Haldibari Municipality",
        pinCode: "736122",
        active: true,
        providersCount: 22,
        activeBookings: 4,
        demandLevel: "GROWING",
    },
    {
        id: "LOC-07",
        name: "Mekhliganj Subdivision",
        pinCode: "736139",
        active: true,
        providersCount: 18,
        activeBookings: 3,
        demandLevel: "GROWING",
    },
];

/* -------------------------------------------------------------------------- */
/*                       15. ADMIN USERS & ROLES                              */
/* -------------------------------------------------------------------------- */

export const mockAdminUsers = [
    {
        id: "ADM-01",
        name: "Sanjib Sen",
        email: "sanjib.admin@nexora.in",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        lastLogin: "Today, 10:14 AM",
        permissions: "Full Platform Governance & Financial Control",
    },
    {
        id: "ADM-02",
        name: "Mousumi Barman",
        email: "mousumi.ops@nexora.in",
        role: "OPERATIONS_ADMIN",
        status: "ACTIVE",
        lastLogin: "Today, 09:30 AM",
        permissions: "Dispatch, Matching & Manpower Allocation",
    },
    {
        id: "ADM-03",
        name: "Tuhin Roy",
        email: "tuhin.kyc@nexora.in",
        role: "VERIFICATION_ADMIN",
        status: "ACTIVE",
        lastLogin: "Yesterday, 06:12 PM",
        permissions: "Provider KYC/Aadhaar Approvals",
    },
    {
        id: "ADM-04",
        name: "Ananya Guha",
        email: "ananya.finance@nexora.in",
        role: "FINANCE_ADMIN",
        status: "ACTIVE",
        lastLogin: "Today, 11:00 AM",
        permissions: "Payouts, Settlements & Commission Ledger",
    },
    {
        id: "ADM-05",
        name: "Dipankar Das",
        email: "dipankar.support@nexora.in",
        role: "SUPPORT_ADMIN",
        status: "ACTIVE",
        lastLogin: "Today, 08:45 AM",
        permissions: "Customer Disputes & Complaint Mediation",
    },
];

/* -------------------------------------------------------------------------- */
/*                       16. AUDIT LOGS                                       */
/* -------------------------------------------------------------------------- */

export const mockAuditLogs = [
    {
        id: "LOG-881",
        timestamp: "20 Nov 2026 11:42:10",
        admin: "Sanjib Sen (Super Admin)",
        action: "UPDATE_COMMISSION_RATE",
        module: "Finance",
        recordId: "COMM-STD",
        reason: "Verified 10% standard marketplace commission lock",
        ip: "192.168.1.10",
    },
    {
        id: "LOG-882",
        timestamp: "20 Nov 2026 11:15:32",
        admin: "Tuhin Roy (Verification)",
        action: "APPROVE_KYC_DOCUMENT",
        module: "KYC Verification",
        recordId: "KYC-505",
        reason: "Aadhaar and wireman permit verified cleanly",
        ip: "192.168.1.14",
    },
    {
        id: "LOG-883",
        timestamp: "20 Nov 2026 10:48:00",
        admin: "Mousumi Barman (Operations)",
        action: "MANUAL_DISPATCH_ASSIGN",
        module: "Service Requests",
        recordId: "REQ-701",
        reason: "Matched Rajesh Karmakar for emergency short circuit repair",
        ip: "192.168.1.12",
    },
    {
        id: "LOG-884",
        timestamp: "20 Nov 2026 09:30:19",
        admin: "Dipankar Das (Support)",
        action: "RESOLVE_COMPLAINT_REFUND",
        module: "Complaints",
        recordId: "CMP-301",
        reason: "Processed full refund for unassigned motor pump booking",
        ip: "192.168.1.18",
    },
    {
        id: "LOG-885",
        timestamp: "20 Nov 2026 08:20:45",
        admin: "Ananya Guha (Finance)",
        action: "EXECUTE_BATCH_SETTLEMENT",
        module: "Finance & Payouts",
        recordId: "SETTLE-B24",
        reason: "Disbursed ₹52,250 weekly provider earnings via bank IMPS",
        ip: "192.168.1.15",
    },
];
