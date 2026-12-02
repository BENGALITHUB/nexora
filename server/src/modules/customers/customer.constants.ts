export const CUSTOMER_SERVICE_CATEGORIES = [
    {
        id: "cat-electrician",
        name: "Electrician",
        slug: "electrician",
        icon: "Zap",
        description: "Concealed wiring, MCB circuit breakers, inverter hookups, and earthing diagnostics.",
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
        description: "Pipeline leak detection, sanitaryware installation, water tank cleaning, and booster pumps.",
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
        description: "Modular furniture assembly, door frame repair, lock fitting, and custom wooden cabinets.",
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
        description: "Split & window AC jet pump cleaning, gas refilling, outdoor bracket mounting, and PCB repairs.",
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
        description: "Deep house sanitization, kitchen chimney degreasing, sofa shampooing, and water tank scrubbing.",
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
        description: "Interior emulsion, exterior weathercoat, water damp proofing, and woodwork varnish.",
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
        description: "Construction helpers, house shifting assistants, goods unloading, and garden landscaping labour.",
        startingPrice: 500,
        subcategories: [
            "House Shifting & Heavy Luggage Handling",
            "Building Material & Brick Unloading",
            "Agricultural & Garden Soil Levelling",
            "Debris & Demolition Waste Clearance",
        ],
    },
] as const;

export const MANPOWER_STATUSES = [
    "DRAFT",
    "PENDING_REVIEW",
    "APPROVED",
    "SOURCING",
    "PARTIALLY_ASSIGNED",
    "ASSIGNED",
    "IN_PROGRESS",
    "COMPLETED",
    "REJECTED",
    "CANCELLED",
    "NEEDS_CLARIFICATION",
    // Legacy compatibility statuses
    "SUBMITTED",
    "UNDER_REVIEW",
    "FULFILLED",
] as const;

export type ManpowerStatus = (typeof MANPOWER_STATUSES)[number];

export const PAYMENT_METHODS = ["CASH", "UPI", "CARD"] as const;
export type CustomerPaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["PENDING", "COMPLETED", "FAILED", "REFUNDED"] as const;
export type CustomerPaymentStatus = (typeof PAYMENT_STATUSES)[number];
