import type {
    CategoryQuestionRecord,
    SubcategoryRecord,
} from "./category.model.js";

export interface InitialServiceCategorySeed {
    categoryId: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    active: boolean;
    displayOrder: number;
    subcategories: SubcategoryRecord[];
    questions: CategoryQuestionRecord[];
}

export const INITIAL_SERVICE_CATALOGUE: InitialServiceCategorySeed[] = [
    {
        categoryId: "cat-electrician",
        name: "Electrician",
        slug: "electrician",
        icon: "Zap",
        description:
            "Concealed wiring, MCB circuit breakers, inverter hookups, and earthing diagnostics.",
        startingPrice: 350,
        active: true,
        displayOrder: 1,
        questions: [
            {
                id: "q-elec-supply",
                prompt: "What type of electrical supply is installed?",
                type: "select",
                options: [
                    "Single-phase residential",
                    "Three-phase commercial/home",
                    "Unsure",
                ],
                required: true,
            },
            {
                id: "q-elec-power-outage",
                prompt: "Is there currently a complete power trip or sparks?",
                type: "boolean",
                required: true,
            },
            {
                id: "q-elec-notes",
                prompt: "Appliance model or room location",
                type: "text",
                required: false,
                placeholder: "E.g. Hall main distribution board or 1.5 Ton AC line",
            },
        ],
        subcategories: [
            {
                id: "sub-elec-wiring",
                name: "Concealed Conduit Wiring",
                slug: "concealed-conduit-wiring",
                description:
                    "New switchboards, damaged wire tracing, and multi-room conduit cabling.",
                active: true,
                services: [
                    {
                        id: "svc-elec-switchboard",
                        name: "Modular Switchboard Repair & Replacement",
                        slug: "modular-switchboard-repair",
                        description:
                            "Inspect burnt sockets, tighten loose terminals, and fit 6A/16A switches.",
                        basePrice: 350,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["switch", "socket", "board", "burn", "spark"],
                    },
                    {
                        id: "svc-elec-room-wiring",
                        name: "Room Rewiring & Conduit Fault Tracing",
                        slug: "room-rewiring-fault-tracing",
                        description:
                            "Trace dead phase lines, test insulation continuity, and replace damaged copper wires.",
                        basePrice: 650,
                        estimatedDuration: "90-120 mins",
                        active: true,
                        keywords: ["wiring", "conduit", "fault", "short circuit"],
                    },
                ],
            },
            {
                id: "sub-elec-inverter",
                name: "Inverter & Battery Setup",
                slug: "inverter-battery-setup",
                description:
                    "Single and dual battery inverter installation, changeover switch, and backup point linking.",
                active: true,
                services: [
                    {
                        id: "svc-elec-inverter-install",
                        name: "Home Inverter & Tubular Battery Installation",
                        slug: "home-inverter-installation",
                        description:
                            "Mount inverter, wire backup phase to distribution box, and test auto-changeover.",
                        basePrice: 550,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["inverter", "ups", "battery", "backup", "power cut"],
                    },
                    {
                        id: "svc-elec-inverter-check",
                        name: "Inverter Charging & Backup Diagnostic",
                        slug: "inverter-charging-diagnostic",
                        description:
                            "Inspect distilled water level, terminal corrosion, output voltage, and fuse.",
                        basePrice: 350,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["inverter repair", "battery terminal", "ups fuse"],
                    },
                ],
            },
            {
                id: "sub-elec-mcb",
                name: "MCB & RCCB Tripping Diagnostic",
                slug: "mcb-rccb-tripping",
                description:
                    "Distribution board breaker replacement, earth leakage isolation, and load balancing.",
                active: true,
                services: [
                    {
                        id: "svc-elec-mcb-replace",
                        name: "Single / Double Pole MCB Replacement",
                        slug: "mcb-replacement",
                        description:
                            "Replace faulty tripping breaker with correctly rated C-curve MCB.",
                        basePrice: 350,
                        estimatedDuration: "30-45 mins",
                        active: true,
                        keywords: ["mcb", "breaker", "trip", "db box"],
                    },
                    {
                        id: "svc-elec-rccb-leak",
                        name: "RCCB Earth Leakage & Overload Inspection",
                        slug: "rccb-earth-leakage",
                        description:
                            "Test circuit-by-circuit earth leakage with clamp meter and balance phase load.",
                        basePrice: 500,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["rccb", "elcb", "shock", "earthing", "trip"],
                    },
                ],
            },
            {
                id: "sub-elec-fan",
                name: "Ceiling Fan & Heavy Chandelier Mount",
                slug: "ceiling-fan-chandelier",
                description:
                    "Ceiling fan, regulator, exhaust fan, and decorative fixture installation.",
                active: true,
                services: [
                    {
                        id: "svc-elec-fan-install",
                        name: "Ceiling Fan & Capacitor Replacement",
                        slug: "ceiling-fan-capacitor",
                        description:
                            "Balance ceiling fan mounting, wire step regulator, and replace weak condenser.",
                        basePrice: 350,
                        estimatedDuration: "40 mins",
                        active: true,
                        keywords: ["fan", "slow fan", "capacitor", "regulator"],
                    },
                ],
            },
            {
                id: "sub-elec-pump-starter",
                name: "Submersible Pump Starter Box",
                slug: "submersible-pump-starter",
                description:
                    "Starter panel capacitors, relay coil checks, and water motor switch wiring.",
                active: true,
                services: [
                    {
                        id: "svc-elec-starter-repair",
                        name: "Water Pump Starter Box & Capacitor Repair",
                        slug: "water-pump-starter-repair",
                        description:
                            "Replace burnt contactor, start/run capacitor, and test amp meter draw.",
                        basePrice: 400,
                        estimatedDuration: "50 mins",
                        active: true,
                        keywords: ["pump", "starter", "motor", "submersible"],
                    },
                ],
            },
            {
                id: "sub-elec-ac-socket",
                name: "AC Power Outlet Installation",
                slug: "ac-power-outlet-installation",
                description:
                    "Heavy-duty 20A/25A power socket, industrial metal clad box, and dedicated line run.",
                active: true,
                services: [
                    {
                        id: "svc-elec-ac-point",
                        name: "Dedicated 20A AC Socket & MCB Outlet Fitting",
                        slug: "dedicated-ac-socket-fitting",
                        description:
                            "Install metal clad AC power point with independent 20A DP switch and MCB.",
                        basePrice: 450,
                        estimatedDuration: "55 mins",
                        active: true,
                        keywords: ["ac socket", "20a outlet", "power plug", "stabilizer"],
                    },
                ],
            },
        ],
    },
    {
        categoryId: "cat-plumber",
        name: "Plumber",
        slug: "plumber",
        icon: "Droplets",
        description:
            "Pipeline leak detection, sanitaryware installation, water tank cleaning, and booster pumps.",
        startingPrice: 300,
        active: true,
        displayOrder: 2,
        questions: [
            {
                id: "q-plumb-pipe-type",
                prompt: "Where is the plumbing line located?",
                type: "select",
                options: [
                    "Exposed wall pipe",
                    "Concealed bathroom tile line",
                    "Overhead terrace line",
                ],
                required: true,
            },
            {
                id: "q-plumb-valve",
                prompt: "Can you shut off the main gate valve before work starts?",
                type: "boolean",
                required: false,
            },
        ],
        subcategories: [
            {
                id: "sub-plumb-leak",
                name: "PVC & CPVC Pipeline Leak Repair",
                slug: "pvc-cpvc-leak-repair",
                description:
                    "Seepage repair, elbow/tee joint replacement, and threaded coupling sealing.",
                active: true,
                services: [
                    {
                        id: "svc-plumb-joint-leak",
                        name: "Exposed Pipe Joint Leak Sealing",
                        slug: "exposed-pipe-leak-sealing",
                        description:
                            "Fix dripping CPVC, UPVC, or GI pipe joints and replace worn washers.",
                        basePrice: 300,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["leak", "pipe", "cpvc", "water drip"],
                    },
                    {
                        id: "svc-plumb-concealed-leak",
                        name: "Concealed Wall Seepage Pipe Repair",
                        slug: "concealed-pipe-repair",
                        description:
                            "Pressure test damp wall pipe run, expose damaged joint, and pressure seal.",
                        basePrice: 750,
                        estimatedDuration: "120 mins",
                        active: true,
                        keywords: ["damp wall", "seepage", "concealed pipe", "bathroom leak"],
                    },
                ],
            },
            {
                id: "sub-plumb-tank",
                name: "Overhead Tank Plumbing & Float Valve",
                slug: "overhead-tank-plumbing",
                description:
                    "Overflow ball-cock valve, air vent pipe, and rooftop water tank cleaning.",
                active: true,
                services: [
                    {
                        id: "svc-plumb-float-valve",
                        name: "Water Tank Float Valve & Overflow Fix",
                        slug: "tank-float-valve-fix",
                        description:
                            "Stop tank overflow with heavy-duty brass float ball valve replacement.",
                        basePrice: 350,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["tank", "overflow", "float valve", "motor"],
                    },
                ],
            },
            {
                id: "sub-plumb-sink",
                name: "Kitchen Sink & Waste Coupling",
                slug: "kitchen-sink-waste-coupling",
                description:
                    "Clogged sink trap clearance, drain pipe fitting, and flexible outlet hoses.",
                active: true,
                services: [
                    {
                        id: "svc-plumb-sink-blockage",
                        name: "Sink Drain Unclogging & Bottle Trap Fit",
                        slug: "sink-unclogging-bottle-trap",
                        description:
                            "Clear grease blockage, seal waste coupling, and eliminate under-sink drips.",
                        basePrice: 350,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["sink", "blocked drain", "kitchen", "waste pipe"],
                    },
                ],
            },
            {
                id: "sub-plumb-bathroom",
                name: "Bathroom Ceramic Fixtures & Faucet Fitting",
                slug: "bathroom-fixtures-faucet",
                description:
                    "Tap spindle replacement, health faucet, flush tank syphon, and shower mixer.",
                active: true,
                services: [
                    {
                        id: "svc-plumb-tap-flush",
                        name: "Flush Tank Repair & Angle Valve Replacement",
                        slug: "flush-tank-angle-valve",
                        description:
                            "Fix continuous cistern run and replace jammed angle cocks or taps.",
                        basePrice: 350,
                        estimatedDuration: "50 mins",
                        active: true,
                        keywords: ["flush", "cistern", "tap", "faucet", "mixer"],
                    },
                ],
            },
            {
                id: "sub-plumb-borewell",
                name: "Submersible Borewell Connection",
                slug: "submersible-borewell-connection",
                description:
                    "Non-return check valve fitting, suction line air-lock bleed, and motor riser seal.",
                active: true,
                services: [
                    {
                        id: "svc-plumb-nrv-motor",
                        name: "Pump Suction Air-Lock & NRV Valve Service",
                        slug: "pump-suction-nrv-service",
                        description:
                            "Fix priming loss, replace brass check valve, and seal union joints.",
                        basePrice: 400,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["borewell", "nrv", "suction", "water pump"],
                    },
                ],
            },
        ],
    },
    {
        categoryId: "cat-carpenter",
        name: "Carpenter",
        slug: "carpenter",
        icon: "Hammer",
        description:
            "Modular furniture assembly, door frame repair, lock fitting, and custom wooden cabinets.",
        startingPrice: 400,
        active: true,
        displayOrder: 3,
        questions: [
            {
                id: "q-carp-material",
                prompt: "Primary door or furniture material?",
                type: "select",
                options: [
                    "Solid timber / Sal / Teak",
                    "Plywood / Laminate board",
                    "WPC / PVC door",
                ],
                required: true,
            },
            {
                id: "q-carp-hardware",
                prompt: "Do you already have replacement locks or hinges?",
                type: "boolean",
                required: false,
            },
        ],
        subcategories: [
            {
                id: "sub-carp-door",
                name: "Wooden Door & Frame Planing",
                slug: "wooden-door-frame-planing",
                description:
                    "Fix swollen monsoon doors, sagging hinges, latches, and tower bolts.",
                active: true,
                services: [
                    {
                        id: "svc-carp-door-plane",
                        name: "Swollen Door Planing & Hinge Alignment",
                        slug: "swollen-door-planing",
                        description:
                            "Trim tight door edges, reset loose hinge screws, and align stopper latch.",
                        basePrice: 400,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["door stuck", "hinge", "wood plane", "frame"],
                    },
                ],
            },
            {
                id: "sub-carp-lock",
                name: "Godrej High-Security Lock Fitting",
                slug: "high-security-lock-fitting",
                description:
                    "Mortise handles, night latches, aldrops, and cupboard cylinder locks.",
                active: true,
                services: [
                    {
                        id: "svc-carp-lock-install",
                        name: "Main Door Mortise / Night Latch Installation",
                        slug: "mortise-night-latch-install",
                        description:
                            "Precision chisel pocket and mount Godrej or Europa security door lock.",
                        basePrice: 450,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["lock", "godrej", "mortise", "latch", "key"],
                    },
                ],
            },
            {
                id: "sub-carp-kitchen",
                name: "Modular Kitchen Shutter Alignment",
                slug: "modular-kitchen-shutter",
                description:
                    "Soft-close hydraulic hinges, drawer channels, and under-sink cabinet trim.",
                active: true,
                services: [
                    {
                        id: "svc-carp-channel-hinge",
                        name: "Cabinet Hydraulic Hinge & Drawer Channel Fix",
                        slug: "cabinet-hinge-drawer-channel",
                        description:
                            "Replace rusty telescopic channels and realign sagging kitchen shutters.",
                        basePrice: 450,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["cabinet", "drawer", "kitchen shutter"],
                    },
                ],
            },
            {
                id: "sub-carp-wardrobe",
                name: "Bed & Wardrobe Assembly",
                slug: "bed-wardrobe-assembly",
                description:
                    "Flat-pack bed setup, hydraulic storage strut fitting, and sliding wardrobe rollers.",
                active: true,
                services: [
                    {
                        id: "svc-carp-bed-assembly",
                        name: "Storage Bed / Wardrobe Assembly & Roller Fix",
                        slug: "bed-wardrobe-assembly-fix",
                        description:
                            "Assemble box bed / almirah frames or replace jammed sliding wardrobe rollers.",
                        basePrice: 550,
                        estimatedDuration: "75 mins",
                        active: true,
                        keywords: ["bed", "wardrobe", "almirah", "sliding door"],
                    },
                ],
            },
            {
                id: "sub-carp-window",
                name: "Window Hinge & Hardware Replacement",
                slug: "window-hinge-hardware",
                description:
                    "Casement stays, brass tower bolts, safety chains, and mosquito mesh frames.",
                active: true,
                services: [
                    {
                        id: "svc-carp-window-hardware",
                        name: "Window Latch, Stay & Mesh Frame Repair",
                        slug: "window-latch-mesh-repair",
                        description:
                            "Replace broken casement stays, handles, and fit magnetic net strips.",
                        basePrice: 400,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["window", "mesh", "tower bolt", "handle"],
                    },
                ],
            },
        ],
    },
    {
        categoryId: "cat-ac-technician",
        name: "AC Technician",
        slug: "ac-technician",
        icon: "Wind",
        description:
            "Split & window AC jet pump cleaning, gas refilling, outdoor bracket mounting, and PCB repairs.",
        startingPrice: 500,
        active: true,
        displayOrder: 4,
        questions: [
            {
                id: "q-ac-unit-type",
                prompt: "What type of AC requires service?",
                type: "select",
                options: ["Split Inverter AC", "Split Non-Inverter AC", "Window AC"],
                required: true,
            },
            {
                id: "q-ac-tonnage",
                prompt: "AC capacity & number of units",
                type: "text",
                required: false,
                placeholder: "E.g. 1.5 Ton Split AC, 1 unit on 2nd floor",
            },
        ],
        subcategories: [
            {
                id: "sub-ac-jet",
                name: "Indoor Unit Deep Foam & Jet Wash",
                slug: "indoor-foam-jet-wash",
                description:
                    "High-pressure evaporator coil wash, blower fin cleaning, and drain line flush.",
                active: true,
                services: [
                    {
                        id: "svc-ac-foam-jet",
                        name: "Split AC Foam & High-Pressure Jet Servicing",
                        slug: "split-ac-foam-jet-service",
                        description:
                            "Waterproof jacket wash of indoor coils, outdoor condenser, and clogged drain pipe.",
                        basePrice: 550,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["ac service", "jet wash", "foam cleaning", "water leak ac"],
                    },
                ],
            },
            {
                id: "sub-ac-gas",
                name: "R32 / R410A Refrigerant Gas Recharge",
                slug: "ac-refrigerant-gas-recharge",
                description:
                    "Nitrogen pressure leak testing, flare nut flaring, vacuuming, and gas top-up.",
                active: true,
                services: [
                    {
                        id: "svc-ac-gas-refill",
                        name: "AC Leak Check & Full Gas Refill",
                        slug: "ac-leak-check-gas-refill",
                        description:
                            "Pinpoint refrigerant leak, repair flare joint, vacuum lines, and recharge gas.",
                        basePrice: 1800,
                        estimatedDuration: "90-120 mins",
                        active: true,
                        keywords: ["ac gas", "low cooling", "r32", "r410a", "refill"],
                    },
                ],
            },
            {
                id: "sub-ac-bracket",
                name: "Heavy Iron Wall Bracket Mounting",
                slug: "ac-wall-bracket-mounting",
                description:
                    "Outdoor condenser wall stand anchoring and anti-vibration rubber pad installation.",
                active: true,
                services: [
                    {
                        id: "svc-ac-bracket-mount",
                        name: "Outdoor Condenser Stand & Core Mounting",
                        slug: "outdoor-condenser-mounting",
                        description:
                            "Install galvanized condenser L-brackets with anchor fasteners and level alignment.",
                        basePrice: 650,
                        estimatedDuration: "60 mins",
                        active: true,
                        keywords: ["ac bracket", "condenser stand", "mounting", "vibration"],
                    },
                ],
            },
            {
                id: "sub-ac-pcb",
                name: "Compressor Capacitor & Sensor Replacement",
                slug: "ac-capacitor-sensor-replacement",
                description:
                    "Inverter outdoor PCB fault check, capacitor swap, and thermistor replacement.",
                active: true,
                services: [
                    {
                        id: "svc-ac-no-cool",
                        name: "AC No-Cooling & Outdoor PCB Diagnostic",
                        slug: "ac-no-cooling-pcb-diagnostic",
                        description:
                            "Test compressor run capacitor, thermistor sensors, and inverter error codes.",
                        basePrice: 500,
                        estimatedDuration: "45 mins",
                        active: true,
                        keywords: ["not cooling", "error code", "capacitor", "pcb"],
                    },
                ],
            },
            {
                id: "sub-ac-shift",
                name: "Complete AC Dismantling & Shifting",
                slug: "ac-dismantling-shifting",
                description:
                    "Refrigerant pump-down, safe copper coil uninstallation, and room-to-room shifting.",
                active: true,
                services: [
                    {
                        id: "svc-ac-uninstall",
                        name: "Split AC Gas Pump-Down & Safe Uninstallation",
                        slug: "split-ac-uninstallation",
                        description:
                            "Lock gas cleanly inside outdoor compressor, cap copper flare ends, and unmount.",
                        basePrice: 600,
                        estimatedDuration: "50 mins",
                        active: true,
                        keywords: ["ac uninstall", "ac shifting", "dismantle"],
                    },
                ],
            },
        ],
    },
    {
        categoryId: "cat-home-cleaning",
        name: "Home Cleaning",
        slug: "home-cleaning",
        icon: "Sparkles",
        description:
            "Deep house sanitization, kitchen chimney degreasing, sofa shampooing, and water tank scrubbing.",
        startingPrice: 450,
        active: true,
        displayOrder: 5,
        questions: [
            {
                id: "q-clean-size",
                prompt: "Approximate size of property / room count",
                type: "select",
                options: [
                    "Single room / Kitchen / Washroom",
                    "2 BHK Apartment / Floor",
                    "3+ BHK Independent House",
                ],
                required: true,
            },
            {
                id: "q-clean-water",
                prompt: "Are electricity and running water available at the site?",
                type: "boolean",
                required: true,
            },
        ],
        subcategories: [
            {
                id: "sub-clean-deep",
                name: "Full House Deep Sanitization",
                slug: "full-house-deep-sanitization",
                description:
                    "Cobweb sweep, skirting wash, switchboard wipe, fan blade, and floor scrub.",
                active: true,
                services: [
                    {
                        id: "svc-clean-full-floor",
                        name: "Complete Apartment Deep Room & Floor Clean",
                        slug: "complete-apartment-deep-clean",
                        description:
                            "Multi-stage mopping, window track vacuuming, wardrobes outer wipe, and balcony wash.",
                        basePrice: 1200,
                        estimatedDuration: "3-4 hours",
                        active: true,
                        keywords: ["deep clean", "full home", "sanitization", "floor scrub"],
                    },
                ],
            },
            {
                id: "sub-clean-bathroom",
                name: "Intense Bathroom Scale & Tile Scrubbing",
                slug: "intense-bathroom-scrubbing",
                description:
                    "Hard-water scale removal, grout scrubbing, WC sanitization, and glass buffing.",
                active: true,
                services: [
                    {
                        id: "svc-clean-bathroom",
                        name: "Bathroom Descaling & Tile Scrub Service",
                        slug: "bathroom-descaling-tile-scrub",
                        description:
                            "Descaling chrome fittings, ceramic tiles, exhaust fan, and floor drain trap.",
                        basePrice: 450,
                        estimatedDuration: "60-75 mins",
                        active: true,
                        keywords: ["bathroom", "tiles", "hard water", "washroom cleaning"],
                    },
                ],
            },
            {
                id: "sub-clean-kitchen",
                name: "Kitchen Chimney & Counter Degreasing",
                slug: "kitchen-chimney-degreasing",
                description:
                    "Baffle/mesh filter boil wash, blower wheel degrease, and tile backsplash cleaning.",
                active: true,
                services: [
                    {
                        id: "svc-clean-chimney",
                        name: "Kitchen Chimney Deep Degreasing Service",
                        slug: "kitchen-chimney-deep-degreasing",
                        description:
                            "Remove accumulated oil grease from filters, oil collector cup, and hood body.",
                        basePrice: 550,
                        estimatedDuration: "75 mins",
                        active: true,
                        keywords: ["chimney", "grease", "kitchen cleaning", "filter"],
                    },
                ],
            },
            {
                id: "sub-clean-sofa",
                name: "Upholstery & Fabric Sofa Foam Wash",
                slug: "upholstery-sofa-foam-wash",
                description:
                    "Vacuum dust extraction, fabric shampoo injection, stain blot, and moisture suction.",
                active: true,
                services: [
                    {
                        id: "svc-clean-sofa-5",
                        name: "3 to 5 Seater Fabric Sofa Shampooing",
                        slug: "sofa-shampoo-extraction",
                        description:
                            "Deep dry vacuuming followed by non-bleach upholstery foam clean and wet extract.",
                        basePrice: 650,
                        estimatedDuration: "75-90 mins",
                        active: true,
                        keywords: ["sofa", "upholstery", "shampoo", "stain removal"],
                    },
                ],
            },
        ],
    },
    {
        categoryId: "cat-painter",
        name: "Painter",
        slug: "painter",
        icon: "Paintbrush",
        description:
            "Interior emulsion, exterior weathercoat, water damp proofing, and woodwork varnish.",
        startingPrice: 600,
        active: true,
        displayOrder: 6,
        questions: [
            {
                id: "q-paint-damp",
                prompt: "Do the walls show flaking plaster or monsoon dampness?",
                type: "boolean",
                required: true,
            },
            {
                id: "q-paint-area",
                prompt: "Estimated rooms or wall square footage",
                type: "text",
                required: false,
                placeholder: "E.g. Master bedroom 14x12 ft + ceiling",
            },
        ],
        subcategories: [
            {
                id: "sub-paint-interior",
                name: "Interior Wall Putty & Plastic Emulsion",
                slug: "interior-putty-emulsion",
                description:
                    "Crack filling, 2-coat acrylic wall putty, primer coat, and washable emulsion finish.",
                active: true,
                services: [
                    {
                        id: "svc-paint-touchup",
                        name: "Single Room Wall Repaint & Putty Touch-Up",
                        slug: "single-room-repaint-touchup",
                        description:
                            "Scrape flaking paint, apply putty patches, sand smooth, and roll double coat paint.",
                        basePrice: 900,
                        estimatedDuration: "Half day",
                        active: true,
                        keywords: ["paint", "putty", "emulsion", "wall", "room paint"],
                    },
                ],
            },
            {
                id: "sub-paint-exterior",
                name: "Exterior Anti-Fungal Weathercoat",
                slug: "exterior-antifungal-weathercoat",
                description:
                    "Algae wire brushing, primer bonding, and UV-resistant exterior weathercoat roller work.",
                active: true,
                services: [
                    {
                        id: "svc-paint-boundary",
                        name: "Balcony / Exterior Wall Weathercoat Coat",
                        slug: "exterior-weathercoat-painting",
                        description:
                            "Clean moss stains and apply anti-fungal exterior acrylic emulsion coat.",
                        basePrice: 1200,
                        estimatedDuration: "Half to full day",
                        active: true,
                        keywords: ["exterior", "weathercoat", "balcony paint", "anti-fungal"],
                    },
                ],
            },
            {
                id: "sub-paint-damp",
                name: "Damp Seepage Proofing & Primer",
                slug: "damp-seepage-proofing",
                description:
                    "Elastomeric waterproof barrier coating for external rain walls and roofs.",
                active: true,
                services: [
                    {
                        id: "svc-paint-damp-seal",
                        name: "Anti-Damp Primer & Waterproof Barrier Treatment",
                        slug: "anti-damp-waterproof-treatment",
                        description:
                            "Wire-brush efflorescence salt deposits and apply elastomeric damp seal coat.",
                        basePrice: 750,
                        estimatedDuration: "2-3 hours",
                        active: true,
                        keywords: ["damp", "waterproof", "seepage paint", "fungus"],
                    },
                ],
            },
            {
                id: "sub-paint-enamel",
                name: "Door & Window Enamel Painting",
                slug: "door-window-enamel-painting",
                description:
                    "Steel window grill de-rusting, wood primer coat, and satin/gloss enamel painting.",
                active: true,
                services: [
                    {
                        id: "svc-paint-grill-door",
                        name: "Window Grill Rust Coat & Door Enamel Touch-Up",
                        slug: "window-grill-door-enamel",
                        description:
                            "Sand metal grills, apply red-oxide zinc primer, and brush finish enamel.",
                        basePrice: 600,
                        estimatedDuration: "2 hours",
                        active: true,
                        keywords: ["enamel", "grill paint", "door polish", "varnish"],
                    },
                ],
            },
        ],
    },
    {
        categoryId: "cat-general-labour",
        name: "General Helper / Labour",
        slug: "general-labour",
        icon: "Users",
        description:
            "Construction helpers, house shifting assistants, goods unloading, and garden landscaping labour.",
        startingPrice: 500,
        active: true,
        displayOrder: 7,
        questions: [],
        subcategories: [
            {
                id: "sub-labour-shifting",
                name: "House Shifting & Heavy Luggage Handling",
                slug: "house-shifting-handling",
                description:
                    "Loading/unloading wardrobes, refrigerators, cartons, and stair shifting support.",
                active: true,
                services: [
                    {
                        id: "svc-labour-shift-helper",
                        name: "Half-Day Shifting & Heavy Lifting Helper",
                        slug: "half-day-shifting-helper",
                        description:
                            "Trained physical helper for furniture moving, truck unloading, and room rearrangement.",
                        basePrice: 500,
                        estimatedDuration: "4 hours",
                        active: true,
                        keywords: ["helper", "shifting", "lifting", "loading", "unloading"],
                    },
                ],
            },
            {
                id: "sub-labour-material",
                name: "Building Material & Brick Unloading",
                slug: "building-material-unloading",
                description:
                    "Sand/aggregate bag shifting, cement sack stacking, and tile box carrying.",
                active: true,
                services: [
                    {
                        id: "svc-labour-brick-shift",
                        name: "Construction Material Stacking Helper",
                        slug: "construction-material-stacking",
                        description:
                            "Carry bricks, cement bags, or renovation tiles neatly to floor point.",
                        basePrice: 600,
                        estimatedDuration: "4-6 hours",
                        active: true,
                        keywords: ["brick", "cement", "material unloading", "helper"],
                    },
                ],
            },
            {
                id: "sub-labour-garden",
                name: "Agricultural & Garden Soil Levelling",
                slug: "garden-soil-levelling",
                description:
                    "Overgrown weed clearing, topsoil spreading, pit digging, and courtyard tidying.",
                active: true,
                services: [
                    {
                        id: "svc-labour-soil-clean",
                        name: "Garden Weed Clearing & Soil Levelling Helper",
                        slug: "garden-weed-soil-levelling",
                        description:
                            "Clear overgrown courtyard shrubs, turn garden soil, and tidy boundary beds.",
                        basePrice: 500,
                        estimatedDuration: "4 hours",
                        active: true,
                        keywords: ["garden", "weed", "soil", "yard cleanup"],
                    },
                ],
            },
            {
                id: "sub-labour-debris",
                name: "Debris & Demolition Waste Clearance",
                slug: "debris-waste-clearance",
                description:
                    "Bagging renovation rubble, broken tile sorting, and compound loading cleanup.",
                active: true,
                services: [
                    {
                        id: "svc-labour-site-clear",
                        name: "Compound Rubble Bagging & Site Clearance",
                        slug: "compound-rubble-clearance",
                        description:
                            "Collect renovation debris into disposal sacks and clear walkways safely.",
                        basePrice: 550,
                        estimatedDuration: "4-5 hours",
                        active: true,
                        keywords: ["debris", "rubble", "waste clearance", "labour"],
                    },
                ],
            },
        ],
    },
];

for (const category of INITIAL_SERVICE_CATALOGUE) {
    const hasOther = category.subcategories.some(
        (sub) => sub.slug === "other" || sub.name.trim().toLowerCase() === "other"
    );
    if (!hasOther) {
        category.subcategories.push({
            id: `sub-${category.slug}-other`,
            name: "Other",
            slug: "other",
            description: `Custom or miscellaneous ${category.name} requirements not listed above.`,
            active: true,
            services: [
                {
                    id: `svc-${category.slug}-other-custom`,
                    name: `Other ${category.name} Inspection & Work`,
                    slug: `other-${category.slug}-work`,
                    description: `Custom ${category.name} doorstep inspection and scope assessment.`,
                    basePrice: category.startingPrice,
                    estimatedDuration: "45-60 mins",
                    active: true,
                    keywords: ["other", "custom", category.name.toLowerCase()],
                },
            ],
        });
    }
}
