import acTechnicianImage from "../../assets/landing/ac-technician.jpg";
import carpenterImage from "../../assets/landing/carpenter.jpg";
import generalHelperImage from "../../assets/landing/general-helper.jpg";
import homeCleaningImage from "../../assets/landing/home-cleaning.jpg";
import electricianImage from "../../assets/landing/nexora-hero.jpg";
import painterImage from "../../assets/landing/painter.jpg";
import plumberImage from "../../assets/landing/plumber.jpg";

export type ServiceCategory = {
    id: string;
    name: string;
    shortName: string;
    description: string;
    badge: string;
    image: string;
    imageAlt: string;
    searchTerms: string[];
};

export type FaqItem = {
    question: string;
    answer: string;
};

export const serviceCategories: ServiceCategory[] = [
    {
        id: "electrician",
        name: "Electrician Services",
        shortName: "Electrician",
        description:
            "Fan repair and installation, lighting, switches, sockets, wiring, MCB repair and electrical inspection.",
        badge: "Electrical",
        image: electricianImage,
        imageAlt: "Electrician installing a light fixture",
        searchTerms: [
            "electrician",
            "fan",
            "light",
            "switch",
            "socket",
            "wiring",
            "mcb",
        ],
    },
    {
        id: "plumber",
        name: "Plumber",
        shortName: "Plumber",
        description:
            "Leak repair, sanitary fittings, water-tank piping, pump checks and everyday plumbing maintenance.",
        badge: "Plumbing",
        image: plumberImage,
        imageAlt: "Plumber repairing bathroom fixtures",
        searchTerms: ["plumber", "leak", "sanitary", "pipe", "water", "pump"],
    },
    {
        id: "carpenter",
        name: "Carpenter",
        shortName: "Carpenter",
        description:
            "Furniture repair, doors and locks, modular fittings, wood restoration and custom carpentry work.",
        badge: "Carpentry",
        image: carpenterImage,
        imageAlt: "Carpenter shaping a piece of wood",
        searchTerms: [
            "carpenter",
            "wood",
            "furniture",
            "door",
            "lock",
            "modular",
        ],
    },
    {
        id: "ac-technician",
        name: "AC Technician",
        shortName: "AC Technician",
        description:
            "Split and window AC cleaning, diagnostics, gas checks and planned seasonal maintenance.",
        badge: "Cooling",
        image: acTechnicianImage,
        imageAlt: "Air-conditioning technician servicing a unit",
        searchTerms: [
            "ac",
            "air conditioner",
            "cooling",
            "hvac",
            "gas",
            "service",
        ],
    },
    {
        id: "home-cleaning",
        name: "Home Cleaning",
        shortName: "Home Cleaning",
        description:
            "Deep home cleaning, kitchen and bathroom cleaning, floor care and pre-event preparation.",
        badge: "Cleaning",
        image: homeCleaningImage,
        imageAlt: "Bright home after a deep-cleaning service",
        searchTerms: [
            "cleaning",
            "cleaner",
            "home",
            "kitchen",
            "bathroom",
            "deep clean",
        ],
    },
    {
        id: "painter",
        name: "Painter",
        shortName: "Painter",
        description:
            "Interior and exterior painting, surface preparation, putty finishing and waterproof coatings.",
        badge: "Painting",
        image: painterImage,
        imageAlt: "Painter applying a smooth finish to an interior wall",
        searchTerms: [
            "painter",
            "paint",
            "wall",
            "putty",
            "waterproof",
            "interior",
            "exterior",
        ],
    },
    {
        id: "general-helper",
        name: "General Helper / Labour",
        shortName: "General Helper",
        description:
            "General helpers and labour for household, shifting, event and site-support requirements.",
        badge: "Manpower",
        image: generalHelperImage,
        imageAlt: "Local workers preparing for a manpower assignment",
        searchTerms: [
            "helper",
            "labour",
            "labor",
            "worker",
            "manpower",
            "shifting",
            "site",
        ],
    },
];

export const faqItems: FaqItem[] = [
    {
        question: "How will service booking work on NEXORA?",
        answer: "A customer will set a service location, choose a category and subcategory, describe the requirement and select a date, time and urgency. NEXORA will then offer the request to eligible nearby providers in configurable distance tiers.",
    },
    {
        question: "Which providers can appear in search and matching?",
        answer: "Only providers whose verification status is VERIFIED and account status is ACTIVE can appear. Availability, relevant service skills and working hours are checked separately before an offer is sent.",
    },
    {
        question: "How does Post Your Requirement work?",
        answer: "Customers can submit a manpower requirement with worker count, location, date, duration, budget and a description. It goes to an Admin queue for manual arrangement and is not automatically matched.",
    },
    {
        question: "Which payment methods are planned for the MVP?",
        answer: "The MVP records cash and UPI or online payment status where feasible. Payment, commission, provider earnings, refunds and settlement remain separate, traceable records. Final commercial terms are configured by Admin.",
    },
    {
        question: "How can a local professional join?",
        answer: "A provider will register by mobile OTP, complete a profile, add services and working hours, and submit the required verification documents. Only Admin can approve a provider for marketplace bookings.",
    },
    {
        question: "Where will NEXORA launch first?",
        answer: "The confirmed MVP launch locations are Dinhata and Cooch Behar. Additional areas can be activated later through Admin configuration rather than code changes.",
    },
];

export const navigationItems = [
    { label: "Home", href: "#hero" },
    { label: "Services", href: "#services" },
    { label: "How It Works", href: "#how-it-works" },
    { label: "Professionals", href: "#professionals" },
    { label: "Manpower", href: "#post-requirement" },
    { label: "Locations", href: "#locations" },
    { label: "FAQ", href: "#faq" },
];

export function findServiceCategory(
    query: string
): ServiceCategory | undefined {
    const normalizedQuery = query.trim().toLocaleLowerCase();

    if (!normalizedQuery) {
        return undefined;
    }

    return serviceCategories.find((service) =>
        [service.name, service.shortName, ...service.searchTerms].some((term) =>
            term.toLocaleLowerCase().includes(normalizedQuery)
        )
    );
}
