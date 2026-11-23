export interface CustomerProfileData {
    id: string;
    fullName: string;
    email: string;
    mobile: string;
    role: "customer";
    status: "active";
    profilePhoto: string;
    location: {
        address: string;
        city: string;
        district: string;
        state: string;
        pinCode: string;
    };
    stats: {
        totalBookings: number;
        activeBookings: number;
        completedServices: number;
        pendingRequests: number;
    };
}

export interface ServiceCategoryItem {
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    image?: string;
    subcategories: string[];
}

export interface ServiceProfessionalItem {
    id: string;
    fullName: string;
    mobile: string;
    profilePhoto: string;
    mainCategory: string;
    additionalCategories: string[];
    skills: string[];
    yearsExperience: number;
    averageRating: number;
    completedJobsCount: number;
    expectedCharges: number;
    serviceArea: string;
    isAvailable: boolean;
    kycVerified: boolean;
    distanceKm: number;
    bio?: string;
}

export interface CustomerServiceRequestItem {
    id: string;
    offerId: string;
    serviceName: string;
    category: string;
    subcategory?: string;
    description: string;
    address: string;
    distanceKm: number;
    urgency: "STANDARD" | "HIGH" | "EMERGENCY";
    requestedDate: string;
    preferredTime: string;
    budget: number;
    createdAt: string;
    status: "PENDING" | "MATCHING" | "ACCEPTED" | "EXPIRED" | "CANCELLED";
    matchedProvider?: {
        id: string;
        name: string;
        phone: string;
        rating: number;
    };
}

export interface CustomerBookingItem {
    id: string;
    bookingId: string;
    serviceName: string;
    category: string;
    providerName: string;
    providerPhone: string;
    providerPhoto?: string;
    scheduledDate: string;
    scheduledTime: string;
    address: string;
    amount: number;
    paymentMethod: "CASH" | "ONLINE" | "UPI";
    paymentStatus: "PENDING" | "PAID";
    serviceOtp: string;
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
    timeline: {
        status: string;
        timestamp: string;
        note: string;
    }[];
}

export interface ManpowerRequirementItem {
    id: string;
    requirementId: string;
    workType: string;
    numWorkers: number;
    description: string;
    address: string;
    city: string;
    pinCode: string;
    requiredDate: string;
    durationDays: number;
    budgetEstimated: number;
    status: "SUBMITTED" | "UNDER_REVIEW" | "IN_PROGRESS" | "FULFILLED" | "REJECTED" | "CANCELLED";
    adminRemarks?: string;
    assignedSupervisor?: string;
    createdAt: string;
}

export interface CustomerMessageItem {
    id: string;
    messageId: string;
    conversationId: string;
    bookingId?: string;
    senderId: string;
    senderRole: "customer" | "provider" | "admin";
    senderName: string;
    recipientId: string;
    text: string;
    sentAt: string;
    read: boolean;
}

export interface CustomerPaymentItem {
    id: string;
    bookingId: string;
    serviceName: string;
    amount: number;
    method: "CASH" | "UPI" | "CARD";
    status: "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";
    date: string;
    transactionRef?: string;
}

export interface CustomerReviewItem {
    id: string;
    reviewId: string;
    bookingId: string;
    serviceName: string;
    providerName: string;
    rating: number;
    comment: string;
    date: string;
    verifiedBooking: boolean;
    providerReply?: string;
}

export interface CustomerSavedAddressItem {
    id: string;
    addressId: string;
    label: "Home" | "Office" | "Other";
    addressLine: string;
    area: string;
    city: string;
    pinCode: string;
    state: string;
    isDefault: boolean;
}

export interface CustomerNotificationItem {
    id: string;
    type: "BOOKING" | "MATCH" | "PAYMENT" | "SYSTEM" | "MANPOWER";
    title: string;
    message: string;
    link: string;
    read: boolean;
    createdAt: string;
}

export interface CustomerComplaintItem {
    id: string;
    ticketId: string;
    category: "PAYMENT_DISPUTE" | "CUSTOMER_ISSUE" | "KYC_INQUIRY" | "APP_ISSUE" | "SAFETY_REPORT";
    subject: string;
    description: string;
    bookingId?: string;
    status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
    createdAt: string;
    resolutionNote?: string;
}

export const INITIAL_CUSTOMER_PROFILE: CustomerProfileData = {
    id: "CUST-DIN-4912",
    fullName: "Ananya Ghosh",
    email: "ananya.ghosh@gmail.com",
    mobile: "+91 97332 18920",
    role: "customer",
    status: "active",
    profilePhoto: "/provider-avatar.jpg",
    location: {
        address: "Babupara, Ward 4, Near Dinhata High School",
        city: "Dinhata",
        district: "Cooch Behar",
        state: "West Bengal",
        pinCode: "736135",
    },
    stats: {
        totalBookings: 6,
        activeBookings: 1,
        completedServices: 4,
        pendingRequests: 1,
    },
};

export const AVAILABLE_REGIONS = [
    { label: "Dinhata Town (Ward 1-16)", pinCode: "736135" },
    { label: "Cooch Behar Sadar", pinCode: "736101" },
    { label: "Bamanhat Border Zone", pinCode: "736133" },
    { label: "Gitaldaha Railway Corridor", pinCode: "736134" },
    { label: "Sitai Block Suburbs", pinCode: "736167" },
];

export const INITIAL_CATEGORIES: ServiceCategoryItem[] = [
    {
        id: "cat-electrician",
        name: "Electrician",
        slug: "electrician",
        icon: "Zap",
        description: "Concealed house wiring, MCB tripping, inverter battery hookups, and earthing diagnostics.",
        startingPrice: 350,
        subcategories: [
            "Concealed Conduit Wiring",
            "Inverter & Battery Setup",
            "MCB & RCCB Tripping Diagnostic",
            "Ceiling Fan & Heavy Chandelier Mount",
            "Submersible Pump Starter Box",
            "AC Power Outlet Installation",
        ],
    },
    {
        id: "cat-plumber",
        name: "Plumber",
        slug: "plumber",
        icon: "Droplets",
        description: "Pipeline leak repair, sanitary ceramic fitting, overhead water tank float valve, and booster pump.",
        startingPrice: 300,
        subcategories: [
            "PVC & CPVC Pipeline Leak Repair",
            "Overhead Tank Plumbing & Float Valve",
            "Kitchen Sink & Waste Coupling",
            "Bathroom Ceramic Fixtures & Faucet Fitting",
            "Submersible Borewell Connection",
        ],
    },
    {
        id: "cat-carpenter",
        name: "Carpenter",
        slug: "carpenter",
        icon: "Hammer",
        description: "Modular furniture assembly, door lock fitting, wooden frame planing, and custom kitchen shutters.",
        startingPrice: 400,
        subcategories: [
            "Wooden Door & Frame Planing",
            "Godrej High-Security Lock Fitting",
            "Modular Kitchen Shutter Alignment",
            "Bed & Wardrobe Assembly",
            "Window Hinge & Hardware Replacement",
        ],
    },
    {
        id: "cat-ac-technician",
        name: "AC Technician",
        slug: "ac-technician",
        icon: "Wind",
        description: "Split & window AC high-pressure jet wash, R32/R410A gas refill, and heavy iron bracket mounting.",
        startingPrice: 500,
        subcategories: [
            "Indoor Unit Deep Foam & Jet Wash",
            "R32 / R410A Refrigerant Gas Recharge",
            "Heavy Iron Wall Bracket Mounting",
            "Compressor Capacitor & Sensor Replacement",
            "Complete AC Dismantling & Shifting",
        ],
    },
    {
        id: "cat-home-cleaning",
        name: "Home Cleaning",
        slug: "home-cleaning",
        icon: "Sparkles",
        description: "Deep house sanitization, kitchen chimney degreasing, bathroom descaling, and sofa shampoo wash.",
        startingPrice: 450,
        subcategories: [
            "Full House Deep Sanitization",
            "Intense Bathroom Scale & Tile Scrubbing",
            "Kitchen Chimney & Counter Degreasing",
            "Upholstery & Fabric Sofa Foam Wash",
        ],
    },
    {
        id: "cat-painter",
        name: "Painter",
        slug: "painter",
        icon: "Paintbrush",
        description: "Wall putty, plastic emulsion, damp seepage protection, and exterior weathercoat painting.",
        startingPrice: 600,
        subcategories: [
            "Interior Wall Putty & Plastic Emulsion",
            "Exterior Anti-Fungal Weathercoat",
            "Damp Seepage Proofing & Primer",
            "Door & Window Enamel Painting",
        ],
    },
    {
        id: "cat-general-labour",
        name: "General Helper / Labour",
        slug: "general-labour",
        icon: "Users",
        description: "House shifting assistance, construction helpers, cement loading/unloading, and garden clearance.",
        startingPrice: 500,
        subcategories: [
            "House Shifting & Heavy Luggage Handling",
            "Building Material & Brick Unloading",
            "Agricultural & Garden Soil Levelling",
            "Debris & Demolition Waste Clearance",
        ],
    },
];

export const INITIAL_PROFESSIONALS: ServiceProfessionalItem[] = [
    {
        id: "PRV-DIN-7821",
        fullName: "Subrata Karmakar",
        mobile: "+91 98321 44589",
        profilePhoto: "/provider-avatar.jpg",
        mainCategory: "Electrician",
        additionalCategories: ["Plumber", "AC Technician"],
        skills: ["Concealed Conduit Wiring", "Inverter Hookup", "MCB Tripping Fix", "Earthing Grounding"],
        yearsExperience: 6,
        averageRating: 4.88,
        completedJobsCount: 142,
        expectedCharges: 350,
        serviceArea: "Dinhata Town (Ward 1-16)",
        isAvailable: true,
        kycVerified: true,
        distanceKm: 1.4,
        bio: "Senior licensed electrical technician and house conduit wiring specialist with 6+ years field experience across Dinhata, Cooch Behar, and Bamanhat.",
    },
    {
        id: "PRV-DIN-7822",
        fullName: "Manoj Das",
        mobile: "+91 94341 55670",
        profilePhoto: "/provider-avatar.jpg",
        mainCategory: "Plumber",
        additionalCategories: ["General Labour"],
        skills: ["PVC Leak Fixing", "Overhead Tank Float Valve", "Ceramic Faucet Fitting", "Water Pump"],
        yearsExperience: 8,
        averageRating: 4.92,
        completedJobsCount: 189,
        expectedCharges: 300,
        serviceArea: "Dinhata Town & Babupara",
        isAvailable: true,
        kycVerified: true,
        distanceKm: 2.2,
        bio: "Master sanitary plumber handling residential water pipes, pump connections, and leak diagnostic inspections.",
    },
    {
        id: "PRV-COB-3104",
        fullName: "Bikash Barman",
        mobile: "+91 96472 11984",
        profilePhoto: "/provider-avatar.jpg",
        mainCategory: "Carpenter",
        additionalCategories: ["Painter"],
        skills: ["Door Frame Planing", "Modular Cabinet Shutter", "Bed & Wardrobe Assembly", "Godrej Lock"],
        yearsExperience: 10,
        averageRating: 4.85,
        completedJobsCount: 215,
        expectedCharges: 400,
        serviceArea: "Cooch Behar Sadar & Dinhata Link",
        isAvailable: true,
        kycVerified: true,
        distanceKm: 4.5,
        bio: "Experienced woodworker and modular furniture installer serving North Bengal homes for over a decade.",
    },
    {
        id: "PRV-COB-3105",
        fullName: "Sanjoy Roy",
        mobile: "+91 97331 88201",
        profilePhoto: "/provider-avatar.jpg",
        mainCategory: "AC Technician",
        additionalCategories: ["Electrician"],
        skills: ["Jet Wash Deep Cleaning", "R32 Gas Recharge", "Outdoor Bracket Mount", "Compressor PCB"],
        yearsExperience: 5,
        averageRating: 4.79,
        completedJobsCount: 98,
        expectedCharges: 500,
        serviceArea: "Dinhata & Bamanhat",
        isAvailable: true,
        kycVerified: true,
        distanceKm: 3.1,
        bio: "Certified HVAC cooling technician with specialized pressure jet pumps and digital manifold gauges.",
    },
];

export const INITIAL_CUSTOMER_REQUESTS: CustomerServiceRequestItem[] = [
    {
        id: "REQ-901",
        offerId: "REQ-901",
        serviceName: "Main MCB Short Circuit Inspection & Fuse Box Tripping",
        category: "Electrician",
        description: "Entire 1st floor power tripped during storm. Sparks from distribution box on meter board.",
        address: "Babupara, Ward 4, Near Dinhata High School",
        distanceKm: 1.4,
        urgency: "EMERGENCY",
        requestedDate: "Today",
        preferredTime: "Within 45 mins",
        budget: 550,
        createdAt: "30 mins ago",
        status: "ACCEPTED",
        matchedProvider: {
            id: "PRV-DIN-7821",
            name: "Subrata Karmakar",
            phone: "+91 98321 44589",
            rating: 4.88,
        },
    },
    {
        id: "REQ-904",
        offerId: "REQ-904",
        serviceName: "Overhead PVC Water Tank Leak & Float Valve Replacement",
        category: "Plumber",
        description: "Overhead 1000L Sintex tank overflow pipe is running continuously. Valve stuck.",
        address: "Babupara, Ward 4, Dinhata",
        distanceKm: 1.8,
        urgency: "STANDARD",
        requestedDate: "Tomorrow",
        preferredTime: "11:00 AM",
        budget: 350,
        createdAt: "2 hours ago",
        status: "MATCHING",
    },
];

export const INITIAL_CUSTOMER_BOOKINGS: CustomerBookingItem[] = [
    {
        id: "BK-8291",
        bookingId: "BK-8291",
        serviceName: "Geyser Power Point 16A Dedicated Line Installation",
        category: "Electrician",
        providerName: "Subrata Karmakar",
        providerPhone: "+91 98321 44589",
        providerPhoto: "/provider-avatar.jpg",
        scheduledDate: "Today",
        scheduledTime: "11:30 AM",
        address: "Babupara, Ward 4, Near Dinhata High School",
        amount: 750,
        paymentMethod: "UPI",
        paymentStatus: "PENDING",
        serviceOtp: "4921",
        status: "PROVIDER_ACCEPTED",
        timeline: [
            { status: "REQUESTED", timestamp: "09:15 AM", note: "You placed booking request." },
            { status: "PROVIDER_ASSIGNED", timestamp: "09:20 AM", note: "Matched with Subrata Karmakar (1.4 km)." },
            { status: "PROVIDER_ACCEPTED", timestamp: "09:23 AM", note: "Provider accepted. Scheduled for 11:30 AM." },
        ],
    },
    {
        id: "BK-8285",
        bookingId: "BK-8285",
        serviceName: "Complete 2BHK Concealed Earthing & Copper Rod Grounding",
        category: "Electrician",
        providerName: "Subrata Karmakar",
        providerPhone: "+91 98321 44589",
        providerPhoto: "/provider-avatar.jpg",
        scheduledDate: "Nov 22, 2026",
        scheduledTime: "02:00 PM",
        address: "Babupara, Ward 4, Dinhata",
        amount: 2400,
        paymentMethod: "UPI",
        paymentStatus: "PAID",
        serviceOtp: "3319",
        status: "RATING_COMPLETED",
        timeline: [
            { status: "REQUESTED", timestamp: "Nov 21, 10:00 AM", note: "Booking placed." },
            { status: "PROVIDER_ACCEPTED", timestamp: "Nov 21, 10:15 AM", note: "Accepted by Subrata Karmakar." },
            { status: "PROVIDER_ARRIVED", timestamp: "Nov 22, 01:50 PM", note: "Provider arrived at site." },
            { status: "SERVICE_STARTED", timestamp: "Nov 22, 02:05 PM", note: "OTP 3319 verified by provider." },
            { status: "SERVICE_COMPLETED", timestamp: "Nov 22, 05:40 PM", note: "Earthing pit and rod installed." },
            { status: "CUSTOMER_CONFIRMED", timestamp: "Nov 22, 05:42 PM", note: "You confirmed satisfaction." },
            { status: "PAYMENT_COMPLETED", timestamp: "Nov 22, 05:45 PM", note: "₹2,400 paid via UPI." },
            { status: "RATING_COMPLETED", timestamp: "Nov 22, 06:12 PM", note: "5.0 ★ review submitted." },
        ],
    },
    {
        id: "BK-8270",
        bookingId: "BK-8270",
        serviceName: "Air Conditioner 2-Ton Outdoor Bracket Mounting",
        category: "AC Technician",
        providerName: "Sanjoy Roy",
        providerPhone: "+91 97331 88201",
        providerPhoto: "/provider-avatar.jpg",
        scheduledDate: "Nov 20, 2026",
        scheduledTime: "11:00 AM",
        address: "Babupara, Ward 4, Dinhata",
        amount: 850,
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        serviceOtp: "6102",
        status: "SERVICE_COMPLETED",
        timeline: [
            { status: "SERVICE_STARTED", timestamp: "Nov 20, 11:15 AM", note: "Service commenced." },
            { status: "SERVICE_COMPLETED", timestamp: "Nov 20, 12:45 PM", note: "Brackets mounted and tested." },
        ],
    },
];

export const INITIAL_MANPOWER_REQUIREMENTS: ManpowerRequirementItem[] = [
    {
        id: "MAN-1021",
        requirementId: "MAN-1021",
        workType: "Concrete Slab Roof Pouring Helpers",
        numWorkers: 4,
        description: "Need 4 energetic construction helpers to carry cement mortar and operate mixture machine for 1-day roof casting.",
        address: "Station Road, Rail Gate 2, Dinhata",
        city: "Dinhata",
        pinCode: "736135",
        requiredDate: "Nov 26, 2026",
        durationDays: 1,
        budgetEstimated: 2400,
        status: "IN_PROGRESS",
        adminRemarks: "Assigned Supervisor Tapas Barman to coordinate group dispatch at 07:30 AM.",
        assignedSupervisor: "Tapas Barman (+91 94348 22109)",
        createdAt: "Yesterday",
    },
    {
        id: "MAN-1018",
        requirementId: "MAN-1018",
        workType: "Hardware Warehouse Cement Bags Unloading",
        numWorkers: 3,
        description: "Unload 250 bags of Ultratech cement from 10-wheeler truck into ground godown.",
        address: "Hospital Road, Dinhata Bazar",
        city: "Dinhata",
        pinCode: "736135",
        requiredDate: "Nov 18, 2026",
        durationDays: 1,
        budgetEstimated: 1800,
        status: "FULFILLED",
        adminRemarks: "Job completed satisfactorily on Nov 18.",
        createdAt: "Nov 16, 2026",
    },
];

export const INITIAL_CUSTOMER_MESSAGES: CustomerMessageItem[] = [
    {
        id: "MSG-01",
        messageId: "MSG-01",
        conversationId: "CONV-BK-8291",
        bookingId: "BK-8291",
        senderId: "PRV-DIN-7821",
        senderRole: "provider",
        senderName: "Subrata Karmakar",
        recipientId: "CUST-DIN-4912",
        text: "Namaskar Ananya Di. I have packed the 16A Anchor heavy modular socket and multi-meter. I will reach your Babupara residence at 11:30 AM sharp.",
        sentAt: "10:15 AM",
        read: true,
    },
    {
        id: "MSG-02",
        messageId: "MSG-02",
        conversationId: "CONV-BK-8291",
        bookingId: "BK-8291",
        senderId: "CUST-DIN-4912",
        senderRole: "customer",
        senderName: "Ananya Ghosh",
        recipientId: "PRV-DIN-7821",
        text: "Thank you Subrata Babu. Please note that the geyser point is on the 1st floor bathroom.",
        sentAt: "10:20 AM",
        read: true,
    },
];

export const INITIAL_CUSTOMER_PAYMENTS: CustomerPaymentItem[] = [
    {
        id: "PAY-BK-8285",
        bookingId: "BK-8285",
        serviceName: "Complete 2BHK Concealed Earthing",
        amount: 2400,
        method: "UPI",
        status: "COMPLETED",
        date: "Nov 22, 2026",
        transactionRef: "UPI-SBIN2632619022",
    },
    {
        id: "PAY-BK-8270",
        bookingId: "BK-8270",
        serviceName: "AC 2-Ton Outdoor Bracket Mount",
        amount: 850,
        method: "CASH",
        status: "COMPLETED",
        date: "Nov 20, 2026",
        transactionRef: "CASH-RECEIPT-8270",
    },
    {
        id: "PAY-BK-8254",
        bookingId: "BK-8254",
        serviceName: "Kitchen Chimney Power Circuit Repair",
        amount: 600,
        method: "UPI",
        status: "COMPLETED",
        date: "Nov 12, 2026",
        transactionRef: "UPI-SBIN2631629810",
    },
];

export const INITIAL_CUSTOMER_REVIEWS: CustomerReviewItem[] = [
    {
        id: "REV-501",
        reviewId: "REV-501",
        bookingId: "BK-8285",
        serviceName: "Complete 2BHK Concealed Earthing",
        providerName: "Subrata Karmakar",
        rating: 5,
        comment: "Excellent work! Subrata Babu arrived right on time with all digital testing meters. Diagnosed high neutral voltage and completed the earth pit neatly. Truly certified expert in Dinhata.",
        date: "Nov 22, 2026",
        verifiedBooking: true,
        providerReply: "Thank you Kamalesh Babu. Always prioritize safety in electrical house wiring.",
    },
    {
        id: "REV-498",
        reviewId: "REV-498",
        bookingId: "BK-8270",
        serviceName: "AC 2-Ton Outdoor Bracket Mount",
        providerName: "Sanjoy Roy",
        rating: 5,
        comment: "Clean bracket mounting with spirit-level precision. Cleaned the floor before leaving.",
        date: "Nov 20, 2026",
        verifiedBooking: true,
    },
];

export const INITIAL_SAVED_ADDRESSES: CustomerSavedAddressItem[] = [
    {
        id: "ADDR-01",
        addressId: "ADDR-01",
        label: "Home",
        addressLine: "Babupara, Ward 4, Near Dinhata High School",
        area: "Babupara",
        city: "Dinhata",
        pinCode: "736135",
        state: "West Bengal",
        isDefault: true,
    },
    {
        id: "ADDR-02",
        addressId: "ADDR-02",
        label: "Office",
        addressLine: "Station Road, Commercial Complex 2nd Floor",
        area: "Station Road",
        city: "Dinhata",
        pinCode: "736135",
        state: "West Bengal",
        isDefault: false,
    },
    {
        id: "ADDR-03",
        addressId: "ADDR-03",
        label: "Other",
        addressLine: "Beside Palace Gate, Cooch Behar Sadar",
        area: "Rajbari Area",
        city: "Cooch Behar",
        pinCode: "736101",
        state: "West Bengal",
        isDefault: false,
    },
];

export const INITIAL_CUSTOMER_NOTIFICATIONS: CustomerNotificationItem[] = [
    {
        id: "NOTIF-CUST-01",
        type: "BOOKING",
        title: "Booking Confirmed: BK-8291",
        message: "Subrata Karmakar accepted your Geyser Power Point installation for today at 11:30 AM.",
        link: "/customer/bookings?id=BK-8291",
        read: false,
        createdAt: "25 mins ago",
    },
    {
        id: "NOTIF-CUST-02",
        type: "MATCH",
        title: "Searching Technicians for REQ-904",
        message: "Your plumbing float valve request is being routed to certified plumbers in Dinhata.",
        link: "/customer/requests",
        read: false,
        createdAt: "2 hours ago",
    },
    {
        id: "NOTIF-CUST-03",
        type: "PAYMENT",
        title: "Payment Receipt Generated: ₹2,400",
        message: "UPI receipt for booking BK-8285 has been generated successfully.",
        link: "/customer/payments",
        read: true,
        createdAt: "Yesterday",
    },
];

export const INITIAL_CUSTOMER_COMPLAINTS: CustomerComplaintItem[] = [
    {
        id: "TKT-CUST-01",
        ticketId: "TKT-9102",
        category: "CUSTOMER_ISSUE",
        subject: "Request additional invoice copy with GST details",
        description: "Need formal tax invoice for 2BHK earthing installation for housing loan audit.",
        status: "RESOLVED",
        createdAt: "Nov 22, 2026",
        resolutionNote: "Digital tax invoice emailed to ananya.ghosh@gmail.com.",
    },
];
