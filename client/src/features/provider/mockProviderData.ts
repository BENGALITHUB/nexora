export interface ProviderProfileData {
    id: string;
    fullName: string;
    email: string;
    mobile: string;
    role: "provider";
    status: "active" | "pending" | "suspended" | "rejected";
    profilePhoto: string;
    bio: string;
    location: {
        address: string;
        city: string;
        district: string;
        state: string;
        pinCode: string;
    };
    providerProfile: {
        mainCategory: string;
        additionalCategories: string[];
        skills: string[];
        yearsExperience: number;
        serviceArea: string;
        workingStart: string;
        workingEnd: string;
        serviceDays: string[];
        expectedCharges: number;
        isAvailable: boolean;
        availabilityStatus: "available" | "unavailable" | "on_break";
        emergencyJobsEnabled: boolean;
        temporaryOffDate: string | null;
        travelRadiusKm: number;
        kycStatus: "pending" | "under_review" | "verified" | "rejected";
        kycRemarks: string | null;
        kycSubmittedAt: string;
        identityDocumentType: string;
        bankAccountName: string;
        bankAccountLast4: string;
        bankIfsc: string;
        bankName: string;
        todayBookingsCount: number;
        completedJobsCount: number;
        averageRating: number;
        totalEarnings: number;
        pendingSettlements: number;
    };
}

export interface IncomingRequestItem {
    id: string;
    customer: string;
    phone: string;
    service: string;
    category: string;
    description: string;
    location: string;
    distance: string;
    date: string;
    time: string;
    urgency: "EMERGENCY" | "SAME_DAY" | "SCHEDULED";
    budget: string;
    expiresAt: string;
    status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
}

export interface BookingTimelineItem {
    status: string;
    timestamp: string;
    note: string;
}

export interface ProviderBookingItem {
    id: string;
    bookingId: string;
    customerName: string;
    customerPhone: string;
    serviceName: string;
    category: string;
    address: string;
    scheduledDate: string;
    scheduledTime: string;
    amount: number;
    commission: number;
    providerNet: number;
    paymentMethod: "CASH" | "ONLINE" | "UPI";
    paymentStatus: "PENDING" | "PAID";
    status:
        | "REQUESTED"
        | "PROVIDER_ASSIGNED"
        | "PROVIDER_ACCEPTED"
        | "PROVIDER_EN_ROUTE"
        | "PROVIDER_ARRIVED"
        | "SERVICE_STARTED"
        | "SERVICE_COMPLETED"
        | "CUSTOMER_CONFIRMED"
        | "PAYMENT_COMPLETED"
        | "RATING_COMPLETED"
        | "CANCELLED";
    serviceOtp: string;
    notes?: string;
    timeline: BookingTimelineItem[];
}

export interface EarningsSummary {
    totalEarnings: string;
    grossVolume: string;
    platformCommission: string;
    monthEarnings: string;
    weekEarnings: string;
    pendingSettlements: string;
    completedSettlements: string;
    settlementCycle: string;
    bankDetails: {
        accountName: string;
        accountLast4: string;
        ifsc: string;
        bankName: string;
    };
    recentTransactions: {
        id: string;
        bookingId: string;
        date: string;
        customerName: string;
        service: string;
        grossAmount: number;
        commissionFee: number;
        netPayout: number;
        status: "SETTLED" | "PENDING_DISBURSEMENT" | "PROCESSING";
        payoutMethod: "IMPS" | "UPI";
    }[];
}

export interface SettlementLedgerItem {
    id: string;
    batchId: string;
    amount: number;
    utrNumber: string;
    bankName: string;
    accountMasked: string;
    date: string;
    status: "PROCESSED" | "INITIATED" | "PENDING";
    period: string;
}

export interface ReviewItem {
    id: string;
    customerName: string;
    bookingId: string;
    rating: number;
    date: string;
    service: string;
    comment: string;
    verifiedBadge: boolean;
    providerReply?: string;
}

export interface NotificationItem {
    id: string;
    type: "KYC" | "BOOKING" | "PAYMENT" | "SYSTEM" | "SECURITY";
    title: string;
    message: string;
    link: string;
    read: boolean;
    createdAt: string;
}

export interface SupportTicketAttachment {
    publicId: string;
    secureUrl: string;
    resourceType: string;
    format?: string;
    originalName?: string;
    mimeType?: string;
    bytes?: number;
}

export interface SupportTicketItem {
    id: string;
    ticketId: string;
    category: "PAYMENT_DISPUTE" | "CUSTOMER_ISSUE" | "KYC_INQUIRY" | "APP_ISSUE" | "SAFETY_REPORT";
    subject: string;
    description: string;
    attachments?: SupportTicketAttachment[];
    status: "OPEN" | "UNDER_REVIEW" | "IN_PROGRESS" | "RESOLVED" | "REJECTED" | "CLOSED";
    createdAt: string;
    updatedAt?: string;
    resolutionNote?: string;
    messageCount?: number;
    unreadCount?: number;
}

export const INITIAL_PROVIDER_PROFILE: ProviderProfileData = {
    id: "PRV-DIN-7821",
    fullName: "Subrata Karmakar",
    email: "subrata.electrician@gmail.com",
    mobile: "+91 98321 44589",
    role: "provider",
    status: "active",
    profilePhoto: "/provider-avatar.jpg",
    bio: "Senior licensed electrical technician and house conduit wiring specialist with 6+ years field experience across Dinhata, Cooch Behar, and Bamanhat. Specialised in smart inverter wiring, earthing grounding, circuit breakers, and load assessment.",
    location: {
        address: "Hospital Road, Beside State Bank Building, Ward 7",
        city: "Dinhata",
        district: "Cooch Behar",
        state: "West Bengal",
        pinCode: "736135",
    },
    providerProfile: {
        mainCategory: "Electrician",
        additionalCategories: ["Plumber", "AC Technician"],
        skills: [
            "Concealed Conduit Wiring",
            "Inverter & Battery Backup Hookup",
            "MCB & RCCB Tripping Diagnostic",
            "Earthing Resistance Testing",
            "Ceiling Fan & Heavy Chandelier Mount",
            "Submersible Pump Starter Box",
            "AC Power Outlet Installation",
        ],
        yearsExperience: 6,
        serviceArea: "Dinhata Town (Ward 1-16)",
        workingStart: "08:00",
        workingEnd: "20:30",
        serviceDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        expectedCharges: 350,
        isAvailable: true,
        availabilityStatus: "available",
        emergencyJobsEnabled: true,
        temporaryOffDate: null,
        travelRadiusKm: 18,
        kycStatus: "verified",
        kycRemarks: "All government documents verified by Regional Desk. Active field operative.",
        kycSubmittedAt: "2026-10-15T10:30:00Z",
        identityDocumentType: "Aadhaar Card",
        bankAccountName: "Subrata Karmakar",
        bankAccountLast4: "4812",
        bankIfsc: "SBIN0000068",
        bankName: "State Bank of India (Dinhata Main Branch)",
        todayBookingsCount: 2,
        completedJobsCount: 142,
        averageRating: 4.88,
        totalEarnings: 48250,
        pendingSettlements: 3420,
    },
};

export const INITIAL_REQUESTS: IncomingRequestItem[] = [
    {
        id: "REQ-901",
        customer: "Ananya Ghosh",
        phone: "+91 97332 18920",
        service: "Main MCB Short Circuit Inspection & Fuse Box Tripping",
        category: "Electrician",
        description: "Entire 1st floor power tripped during storm. Sparks from distribution box on meter board.",
        location: "Babupara, Ward 4, Near Dinhata High School",
        distance: "1.4 km away",
        date: "Today",
        time: "Within 45 mins",
        urgency: "EMERGENCY",
        budget: "₹550",
        expiresAt: new Date(Date.now() + 180000).toISOString(), // 3 mins from now
        status: "PENDING",
    },
    {
        id: "REQ-902",
        customer: "Debabrata Roy",
        phone: "+91 94348 76541",
        service: "Luminous Inverter Wiring & Battery Trolley Connection",
        category: "Electrician",
        description: "Bought new 1100VA inverter set. Require clean wiring backfeed to 4 switchboards.",
        location: "Station Road, Rail Colony Gate 2, Dinhata",
        distance: "2.8 km away",
        date: "Today",
        time: "03:30 PM",
        urgency: "SAME_DAY",
        budget: "₹850",
        expiresAt: new Date(Date.now() + 420000).toISOString(), // 7 mins from now
        status: "PENDING",
    },
    {
        id: "REQ-903",
        customer: "Priyanka Saha",
        phone: "+91 98320 54129",
        service: "3x Havells Ceiling Fan Mount with High Hook Dowels",
        category: "Electrician",
        description: "New false ceiling room setup, hook screws already inserted. Need testing and balancing.",
        location: "Gitaldaha Road, Vivekananda Pally, Dinhata",
        distance: "3.5 km away",
        date: "Tomorrow",
        time: "10:00 AM",
        urgency: "SCHEDULED",
        budget: "₹600",
        expiresAt: new Date(Date.now() + 900000).toISOString(), // 15 mins from now
        status: "PENDING",
    },
];

export const INITIAL_BOOKINGS: ProviderBookingItem[] = [
    {
        id: "BK-8291",
        bookingId: "BK-8291",
        customerName: "Ranjit Roy",
        customerPhone: "+91 94341 98231",
        serviceName: "Geyser Power Point 16A Dedicated Line Installation",
        category: "Electrician",
        address: "Kamarpara, Ward 11, Dinhata Sub-Division",
        scheduledDate: "Today",
        scheduledTime: "11:30 AM",
        amount: 750,
        commission: 75,
        providerNet: 675,
        paymentMethod: "UPI",
        paymentStatus: "PENDING",
        status: "PROVIDER_ACCEPTED",
        serviceOtp: "4921",
        notes: "Customer has purchased 4 sq mm Finolex wire and Anchor 16A modular socket.",
        timeline: [
            { status: "REQUESTED", timestamp: "09:15 AM", note: "Customer submitted urgent geyser line installation request." },
            { status: "PROVIDER_ASSIGNED", timestamp: "09:20 AM", note: "Algorithm matched Subrata Karmakar based on proximity." },
            { status: "PROVIDER_ACCEPTED", timestamp: "09:23 AM", note: "Subrata Karmakar accepted the assignment." },
        ],
    },
    {
        id: "BK-8290",
        bookingId: "BK-8290",
        customerName: "Moushumi Das",
        customerPhone: "+91 96472 88102",
        serviceName: "Submersible Pump Starter Box Contactor Replacement",
        category: "Electrician",
        address: "Bamanhat Bazar Link, Border Road, Cooch Behar",
        scheduledDate: "Today",
        scheduledTime: "01:45 PM",
        amount: 1100,
        commission: 110,
        providerNet: 990,
        paymentMethod: "CASH",
        paymentStatus: "PENDING",
        status: "PROVIDER_EN_ROUTE",
        serviceOtp: "7814",
        notes: "Agricultural single-phase pump not turning on. Starter relay buzzing.",
        timeline: [
            { status: "REQUESTED", timestamp: "08:30 AM", note: "Booking scheduled via NEXORA Instant dispatch." },
            { status: "PROVIDER_ACCEPTED", timestamp: "08:35 AM", note: "Accepted by technician." },
            { status: "PROVIDER_EN_ROUTE", timestamp: "11:00 AM", note: "Technician on two-wheeler en route with test multi-meter." },
        ],
    },
    {
        id: "BK-8285",
        bookingId: "BK-8285",
        customerName: "Kamalesh Sen",
        customerPhone: "+91 98322 00192",
        serviceName: "Complete 2BHK Concealed Earthing & Copper Rod Grounding",
        category: "Electrician",
        address: "Netaji Road, Ward 3, Dinhata Town",
        scheduledDate: "Yesterday",
        scheduledTime: "02:00 PM",
        amount: 2400,
        commission: 240,
        providerNet: 2160,
        paymentMethod: "UPI",
        paymentStatus: "PAID",
        status: "RATING_COMPLETED",
        serviceOtp: "3319",
        notes: "Chemical earthing pit with 10 ft GI pipe and bentonite compound executed.",
        timeline: [
            { status: "REQUESTED", timestamp: "Nov 21, 10:00 AM", note: "Booking initiated" },
            { status: "PROVIDER_ACCEPTED", timestamp: "Nov 21, 10:15 AM", note: "Accepted" },
            { status: "PROVIDER_ARRIVED", timestamp: "Nov 22, 01:50 PM", note: "Arrived at location" },
            { status: "SERVICE_STARTED", timestamp: "Nov 22, 02:05 PM", note: "Customer verified OTP 3319" },
            { status: "SERVICE_COMPLETED", timestamp: "Nov 22, 05:40 PM", note: "Earthing resistance measured at 1.8 ohms" },
            { status: "PAYMENT_COMPLETED", timestamp: "Nov 22, 05:45 PM", note: "₹2,400 received via PhonePe UPI" },
            { status: "RATING_COMPLETED", timestamp: "Nov 22, 06:12 PM", note: "Customer gave 5.0 ★ rating with review" },
        ],
    },
    {
        id: "BK-8270",
        bookingId: "BK-8270",
        customerName: "Bimal Barman",
        customerPhone: "+91 97331 44510",
        serviceName: "Air Conditioner 2-Ton Outdoor Bracket Mounting",
        category: "AC Technician",
        address: "Chowpathi, Near Cooch Behar Central Bus Stand",
        scheduledDate: "Nov 20, 2026",
        scheduledTime: "11:00 AM",
        amount: 850,
        commission: 85,
        providerNet: 765,
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        status: "SERVICE_COMPLETED",
        serviceOtp: "6102",
        notes: "Heavy MS angle brackets bolted with M10 expansion anchors.",
        timeline: [
            { status: "SERVICE_STARTED", timestamp: "Nov 20, 11:15 AM", note: "Job started" },
            { status: "SERVICE_COMPLETED", timestamp: "Nov 20, 12:45 PM", note: "Installation finished cleanly" },
        ],
    },
];

export const INITIAL_EARNINGS: EarningsSummary = {
    totalEarnings: "₹48,250",
    grossVolume: "₹53,600",
    platformCommission: "₹5,350 (10%)",
    monthEarnings: "₹18,450",
    weekEarnings: "₹5,200",
    pendingSettlements: "₹3,420",
    completedSettlements: "₹44,830",
    settlementCycle: "Every Tuesday & Friday via Bank IMPS",
    bankDetails: {
        accountName: "Subrata Karmakar",
        accountLast4: "4812",
        ifsc: "SBIN0000068",
        bankName: "State Bank of India (Dinhata Branch)",
    },
    recentTransactions: [
        {
            id: "TXN-719",
            bookingId: "BK-8285",
            date: "Nov 22, 2026",
            customerName: "Kamalesh Sen",
            service: "Concealed Earthing & Copper Grounding",
            grossAmount: 2400,
            commissionFee: 240,
            netPayout: 2160,
            status: "PENDING_DISBURSEMENT",
            payoutMethod: "IMPS",
        },
        {
            id: "TXN-718",
            bookingId: "BK-8270",
            date: "Nov 20, 2026",
            customerName: "Bimal Barman",
            service: "AC 2-Ton Outdoor Bracket Mount",
            grossAmount: 850,
            commissionFee: 85,
            netPayout: 765,
            status: "SETTLED",
            payoutMethod: "IMPS",
        },
        {
            id: "TXN-717",
            bookingId: "BK-8254",
            date: "Nov 18, 2026",
            customerName: "Sujit Adhikary",
            service: "Distribution Box MCB Overhaul",
            grossAmount: 1450,
            commissionFee: 145,
            netPayout: 1305,
            status: "SETTLED",
            payoutMethod: "IMPS",
        },
        {
            id: "TXN-716",
            bookingId: "BK-8241",
            date: "Nov 15, 2026",
            customerName: "Arundhati Roy",
            service: "Inverter Auto-Cut Circuit Board Repair",
            grossAmount: 950,
            commissionFee: 95,
            netPayout: 855,
            status: "SETTLED",
            payoutMethod: "IMPS",
        },
    ],
};

export const INITIAL_SETTLEMENTS: SettlementLedgerItem[] = [
    {
        id: "SET-104",
        batchId: "BATCH-202611-04",
        amount: 8450,
        utrNumber: "SBIN263261904221",
        bankName: "State Bank of India",
        accountMasked: "•••• 4812",
        date: "Nov 18, 2026",
        status: "PROCESSED",
        period: "Nov 11 - Nov 17, 2026",
    },
    {
        id: "SET-103",
        batchId: "BATCH-202611-03",
        amount: 11200,
        utrNumber: "SBIN263198841029",
        bankName: "State Bank of India",
        accountMasked: "•••• 4812",
        date: "Nov 11, 2026",
        status: "PROCESSED",
        period: "Nov 04 - Nov 10, 2026",
    },
    {
        id: "SET-102",
        batchId: "BATCH-202611-02",
        amount: 9800,
        utrNumber: "SBIN263127631908",
        bankName: "State Bank of India",
        accountMasked: "•••• 4812",
        date: "Nov 04, 2026",
        status: "PROCESSED",
        period: "Oct 28 - Nov 03, 2026",
    },
];

export const INITIAL_REVIEWS: ReviewItem[] = [
    {
        id: "REV-501",
        customerName: "Kamalesh Sen",
        bookingId: "BK-8285",
        rating: 5,
        date: "Nov 22, 2026",
        service: "Concealed Earthing & Copper Grounding",
        comment: "Excellent work! Subrata Babu arrived right on time with all digital testing meters. Diagnosed high neutral voltage and completed the earth pit neatly. Truly certified expert in Dinhata.",
        verifiedBadge: true,
        providerReply: "Thank you Kamalesh Babu. Always prioritize safety in electrical house wiring.",
    },
    {
        id: "REV-502",
        customerName: "Bimal Barman",
        bookingId: "BK-8270",
        rating: 5,
        date: "Nov 20, 2026",
        service: "AC 2-Ton Outdoor Bracket Mount",
        comment: "Heavy iron bracket installed with precision levelling. Very polite and cleaned up drill dust before leaving.",
        verifiedBadge: true,
    },
    {
        id: "REV-503",
        customerName: "Sujit Adhikary",
        bookingId: "BK-8254",
        rating: 4,
        date: "Nov 18, 2026",
        service: "Distribution Box MCB Overhaul",
        comment: "Good service and transparent pricing. 10% platform commission is fair. Fixed recurring tripping problem.",
        verifiedBadge: true,
    },
    {
        id: "REV-504",
        customerName: "Tapati Mukherjee",
        bookingId: "BK-8212",
        rating: 5,
        date: "Nov 10, 2026",
        service: "Kitchen Modular Switchboard Re-routing",
        comment: "Prompt response. Solved induction cooker power socket issue without damaging tiles.",
        verifiedBadge: true,
    },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
    {
        id: "NOTIF-01",
        type: "BOOKING",
        title: "New Instant Match Available",
        message: "Emergency MCB short circuit repair requested at Babupara (1.4 km). Respond within 3 minutes.",
        link: "/provider/requests",
        read: false,
        createdAt: "2 mins ago",
    },
    {
        id: "NOTIF-02",
        type: "KYC",
        title: "KYC Profile Verified & Approved",
        message: "Your Aadhaar and Trade Credential documents have been verified by Cooch Behar Regional Operations.",
        link: "/provider/kyc",
        read: false,
        createdAt: "1 hour ago",
    },
    {
        id: "NOTIF-03",
        type: "PAYMENT",
        title: "Weekly IMPS Settlement Processed",
        message: "₹8,450 disbursed to your SBI Account (ending 4812). UTR: SBIN263261904221.",
        link: "/provider/settlements",
        read: true,
        createdAt: "Yesterday",
    },
    {
        id: "NOTIF-04",
        type: "SYSTEM",
        title: "Festival Demand Surge in Cooch Behar",
        message: "Increased customer service requests expected across Dinhata Town. Keep availability active to receive higher job density.",
        link: "/provider/availability",
        read: true,
        createdAt: "3 days ago",
    },
];

export const INITIAL_SUPPORT_TICKETS: SupportTicketItem[] = [
    {
        id: "SUP-01",
        ticketId: "TKT-4182",
        category: "PAYMENT_DISPUTE",
        subject: "Delay in bank IMPS credit reflection for batch 202611-04",
        description: "UTR SBIN263261904221 was generated yesterday, confirming credit time with nodal bank.",
        status: "RESOLVED",
        createdAt: "Nov 19, 2026",
        updatedAt: "Nov 20, 2026",
        resolutionNote: "SBI core banking clearance completed. Credited successfully.",
    },
    {
        id: "SUP-02",
        ticketId: "TKT-4198",
        category: "APP_ISSUE",
        subject: "Request additional trade badge for Air Conditioner repairs",
        description: "Completed DAIKIN VRV training course and uploaded certification in KYC vault.",
        status: "IN_PROGRESS",
        createdAt: "Nov 21, 2026",
        updatedAt: "Nov 22, 2026",
    },
];
