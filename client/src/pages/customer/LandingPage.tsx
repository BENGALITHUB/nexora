import {
    BadgeCheck,
    BellRing,
    BriefcaseBusiness,
    CalendarDays,
    Check,
    Clock3,
    Compass,
    Handshake,
    HardHat,
    LocateFixed,
    MapPin,
    Minus,
    Search,
    ShieldCheck,
    Sparkles,
    Star,
    UserCheck,
    Users,
    Wrench,
    X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import heroImage from "../../assets/landing/nexora-hero.jpg";
import { LandingFooter } from "../../components/LandingFooter";
import { LandingHeader } from "../../components/LandingHeader";
import {
    GoogleMapsLocationPicker,
    type ConfirmedGoogleLocation,
} from "../../components/customer/GoogleMapsLocationPicker";
import { NearbyProvidersMapSection } from "../../components/landing/NearbyProvidersMapSection";
import {
    StatusDialog,
    type DialogContent,
} from "../../components/StatusDialog";
import {
    getCurrentUser,
    logout,
    type PublicUser,
} from "../../features/auth/authApi";
import {
    fetchPublicCatalogue,
    type PublicCategoryItem,
} from "../../features/categories/publicCatalogueApi";
import {
    buildCustomerRequestUrl,
    saveBookingIntent,
} from "../../features/customer/bookingIntent";
import {
    faqItems,
    findServiceCategory,
    serviceCategories,
} from "../../features/landing/landingContent";
import {
    fetchNearbyPublicProviders,
    type PublicNearbyProvider,
} from "../../features/public/publicDiscoveryApi";
import { useMediaManifest } from "../../services/mediaService";

const primaryButton =
    "inline-flex min-h-12 items-center justify-center rounded-full bg-[#C6A56B] px-7 py-3 text-sm font-bold text-[#101F30] shadow-[0_12px_35px_rgba(198,165,107,0.26)] transition hover:-translate-y-0.5 hover:bg-[#E0C797] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#101F30]";

const navyButton =
    "inline-flex min-h-12 items-center justify-center rounded-full bg-[#101F30] px-7 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#182C43] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C6A56B]";

const outlineButton =
    "inline-flex min-h-12 items-center justify-center rounded-full border border-[#101F30]/25 bg-transparent px-7 py-3 text-sm font-bold text-[#101F30] transition hover:-translate-y-0.5 hover:border-[#C6A56B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C6A56B]";

const eyebrowClass =
    "inline-flex items-center gap-3 text-[0.8125rem] font-bold uppercase tracking-[0.18em] text-[#9E7F46] before:h-px before:w-5 before:bg-[#C6A56B]";

const sectionTitleClass =
    "mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-[1.08] tracking-[-0.02em] text-[#101F30] sm:text-5xl";

const steps = [
    {
        icon: MapPin,
        title: "Set your location",
        description:
            "Use GPS, location search, a map pin, address or PIN code, with manual entry available.",
    },
    {
        icon: Wrench,
        title: "Choose a service",
        description:
            "Search the catalogue or select a category, subcategory and the service you need.",
    },
    {
        icon: UserCheck,
        title: "Match with a provider",
        description:
            "Eligible nearby providers receive a time-limited offer in configurable radius tiers.",
    },
    {
        icon: Check,
        title: "Track to completion",
        description:
            "Follow booking progress, record payment and leave a review after the work is complete.",
    },
];

const platformBenefits = [
    {
        icon: LocateFixed,
        title: "Location-based discovery",
        description:
            "Search is planned around 5 km, 10 km and 20 km radius tiers configured by Admin.",
    },
    {
        icon: ShieldCheck,
        title: "Verification-led eligibility",
        description:
            "Only Admin-verified, active providers can appear in the normal marketplace.",
    },
    {
        icon: BriefcaseBusiness,
        title: "Seven MVP categories",
        description:
            "The initial catalogue covers the exact seven service categories defined in the SRS.",
    },
    {
        icon: CalendarDays,
        title: "Structured booking progress",
        description:
            "Every important booking stage is designed to retain its actor, timestamp and history.",
    },
    {
        icon: BellRing,
        title: "Internal notifications",
        description:
            "Updates stay inside NEXORA through MongoDB, Socket.IO and REST—without third-party push.",
    },
    {
        icon: Handshake,
        title: "Local operations first",
        description:
            "The MVP begins in Dinhata and Cooch Behar with Admin support for unmatched requests.",
    },
];

const providerSteps = [
    "Register with mobile OTP",
    "Create a professional profile",
    "Add skills and service areas",
    "Submit KYC documents privately",
    "Complete Admin verification",
    "Set availability and receive offers",
];

export function LandingPage() {
    const navigate = useNavigate();
    const { getMediaUrl } = useMediaManifest();
    const [dialogContent, setDialogContent] = useState<DialogContent | null>(
        null
    );
    const [serviceQuery, setServiceQuery] = useState("");
    const [confirmedLocation, setConfirmedLocation] =
        useState<ConfirmedGoogleLocation | null>(null);
    const [showLocationModal, setShowLocationModal] = useState(false);
    const [catalogueCategories, setCatalogueCategories] = useState<
        PublicCategoryItem[]
    >([]);
    const [radiusKm, setRadiusKm] = useState<5 | 10 | 20>(10);
    const [hasSearchedNearby, setHasSearchedNearby] = useState(false);
    const [nearbyProviders, setNearbyProviders] = useState<
        PublicNearbyProvider[]
    >([]);
    const [nearbyLoading, setNearbyLoading] = useState(false);
    const [nearbyError, setNearbyError] = useState<string | null>(null);
    const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
    const [authModalProvider, setAuthModalProvider] =
        useState<PublicNearbyProvider | null>(null);
    const [roleBlockProvider, setRoleBlockProvider] =
        useState<PublicNearbyProvider | null>(null);

    const [searchMessage, setSearchMessage] = useState("");
    const [providerFilter, setProviderFilter] = useState("all");
    const [openFaq, setOpenFaq] = useState<number | null>(0);
    const today = new Date().toLocaleDateString("en-CA");

    useEffect(() => {
        let mounted = true;
        getCurrentUser()
            .then(({ user }) => {
                if (mounted) setCurrentUser(user);
            })
            .catch(() => {
                if (mounted) setCurrentUser(null);
            });
        fetchPublicCatalogue()
            .then((cats) => {
                if (mounted && Array.isArray(cats)) {
                    setCatalogueCategories(cats);
                }
            })
            .catch(() => {
                // Fallback to static catalogue labels if offline
            });
        return () => {
            mounted = false;
        };
    }, []);

    const executeNearbySearch = useCallback(
        async (
            loc: ConfirmedGoogleLocation,
            radius: 5 | 10 | 20,
            serviceText: string
        ) => {
            setNearbyLoading(true);
            setNearbyError(null);
            try {
                const res = await fetchNearbyPublicProviders({
                    lat: loc.latitude,
                    lng: loc.longitude,
                    radiusKm: radius,
                    service: serviceText.trim() || undefined,
                });
                setNearbyProviders(res.providers);
            } catch (err) {
                setNearbyError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load nearby service providers."
                );
            } finally {
                setNearbyLoading(false);
            }
        },
        []
    );

    const openPortalNotice = () => {
        setDialogContent({
            title: "Portal access is not connected yet",
            description:
                "Customer and Provider authentication is defined in the SRS but the project is still in its implementation phase. No sign-in or registration data is being collected from this landing page.",
        });
    };

    const handleSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!confirmedLocation) {
            setSearchMessage(
                "Please select your service location on the map or via address search first."
            );
            setShowLocationModal(true);
            return;
        }

        const match = findServiceCategory(serviceQuery);
        if (match) {
            setProviderFilter(match.id);
        }
        setSearchMessage("");
        setHasSearchedNearby(true);
        void executeNearbySearch(confirmedLocation, radiusKm, serviceQuery);
        setTimeout(() => {
            document.getElementById("nearby-providers")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        }, 80);
    };

    const handleRadiusChange = (nextRadius: 5 | 10 | 20) => {
        setRadiusKm(nextRadius);
        if (confirmedLocation && hasSearchedNearby) {
            void executeNearbySearch(
                confirmedLocation,
                nextRadius,
                serviceQuery
            );
        }
    };

    const handleBookProvider = (provider: PublicNearbyProvider) => {
        if (!confirmedLocation) {
            setShowLocationModal(true);
            return;
        }
        const matchedCat =
            catalogueCategories.find((c) =>
                provider.categories.some(
                    (pc) => pc.toLowerCase() === c.name.toLowerCase()
                )
            )?.name || provider.primaryCategory;

        saveBookingIntent({
            providerId: provider.id,
            organizationName: provider.organizationName,
            category: matchedCat,
            serviceName: serviceQuery.trim() || provider.primaryCategory,
            location: confirmedLocation,
            radiusKm,
        });

        if (currentUser?.role === "customer") {
            navigate(
                buildCustomerRequestUrl({
                    providerId: provider.id,
                    category: matchedCat,
                    serviceName: serviceQuery.trim() || provider.primaryCategory,
                })
            );
            return;
        }

        if (currentUser) {
            setRoleBlockProvider(provider);
            return;
        }

        setAuthModalProvider(provider);
    };

    const handleManpowerSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setDialogContent({
            title: "Manpower submission is not connected yet",
            description:
                "The form fields match FR-14, but the authenticated Admin queue and API are not implemented. Your entries remain in this browser and have not been submitted or stored.",
        });
    };

    const openLegalNotice = (title: string) => {
        setDialogContent({
            title: `${title} is awaiting owner review`,
            description:
                "This policy cannot be published accurately until the operating entity, contact details, data practices, payment rules and cancellation terms are confirmed and legally reviewed.",
        });
    };

    return (
        <div className="min-h-screen overflow-x-clip bg-[#F8F6F1] font-['Manrope',system-ui,sans-serif] text-[#101F30] antialiased selection:bg-[#C6A56B] selection:text-[#101F30]">
            <a
                className="fixed left-4 top-3 z-[80] -translate-y-24 rounded-full bg-[#101F30] px-5 py-3 text-sm font-bold text-white transition focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-[#C6A56B]"
                href="#main-content"
            >
                Skip to main content
            </a>

            <LandingHeader
                currentUser={currentUser}
                onUserChange={setCurrentUser}
            />

            <main id="main-content">
                <section
                    className="relative isolate overflow-hidden bg-[#F8F6F1] pb-20 pt-14 sm:pb-24 sm:pt-20 lg:min-h-[calc(100vh-5rem)] lg:py-24"
                    id="hero"
                >
                    <div className="pointer-events-none absolute -right-48 -top-52 -z-10 size-[42rem] rounded-full bg-[#C6A56B]/12 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-60 -left-36 -z-10 size-[36rem] rounded-full bg-[#697B76]/10 blur-3xl" />

                    <div className="mx-auto grid w-full max-w-[82.5rem] items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16">
                        <div className="relative z-10">
                            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#C6A56B]/30 bg-white/75 px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-[#697B76] shadow-sm backdrop-blur">
                                <span
                                    className="size-2 rounded-full bg-[#C6A56B]"
                                    aria-hidden="true"
                                />
                                Dinhata &amp; Cooch Behar launch
                            </div>

                            <h1 className="mt-7 max-w-3xl font-['Cormorant_Garamond',Georgia,serif] text-[clamp(3.6rem,8vw,6.6rem)] font-semibold leading-[0.88] tracking-[-0.045em] text-[#101F30]">
                                The Right Help.
                                <span className="mt-2 block italic text-[#9E7F46]">
                                    Right Around You.
                                </span>
                            </h1>
                            <p className="mt-7 max-w-2xl text-lg leading-8 text-[#576561] sm:text-xl">
                                Discover local services, request skilled
                                manpower and connect with eligible nearby
                                professionals through one trusted marketplace.
                            </p>

                            <form
                                className="mt-9 rounded-[1.4rem] border border-[#101F30]/8 bg-white p-3 shadow-[0_20px_50px_rgba(16,31,48,0.1)]"
                                onSubmit={handleSearch}
                                aria-label="Search NEXORA services"
                            >
                                <div className="grid gap-2 md:grid-cols-[0.8fr_1.25fr_auto]">
                                    <button
                                        type="button"
                                        onClick={() => setShowLocationModal(true)}
                                        className="flex min-h-16 items-center gap-3 rounded-2xl px-4 text-left transition hover:bg-[#F2EFE9] focus-visible:bg-[#F2EFE9] focus-visible:outline-none"
                                    >
                                        <MapPin
                                            className="shrink-0 text-[#9E7F46]"
                                            aria-hidden="true"
                                            size={20}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#83918D]">
                                                Select location
                                            </span>
                                            <span
                                                className={`mt-0.5 block truncate text-sm font-bold ${
                                                    confirmedLocation
                                                        ? "text-[#101F30]"
                                                        : "text-[#83918D]"
                                                }`}
                                            >
                                                {confirmedLocation
                                                    ? confirmedLocation.city ||
                                                      confirmedLocation.formattedAddress
                                                    : "Choose service location…"}
                                            </span>
                                        </span>
                                    </button>

                                    <label className="flex min-h-16 items-center gap-3 border-[#E9E5DD] rounded-2xl px-4 transition focus-within:bg-[#F2EFE9] md:border-l">
                                        <Search
                                            className="shrink-0 text-[#9E7F46]"
                                            aria-hidden="true"
                                            size={20}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-[0.7rem] font-bold uppercase tracking-[0.12em] text-[#83918D]">
                                                What service do you need?
                                            </span>
                                            <input
                                                className="mt-0.5 w-full bg-transparent text-sm font-semibold text-[#101F30] outline-none placeholder:font-medium placeholder:text-[#83918D]"
                                                type="search"
                                                list="landing-service-catalogue"
                                                value={serviceQuery}
                                                onChange={(event) =>
                                                    setServiceQuery(
                                                        event.target.value
                                                    )
                                                }
                                                placeholder="Electrician, AC repair, painter..."
                                            />
                                            <datalist id="landing-service-catalogue">
                                                {(catalogueCategories.length > 0
                                                    ? catalogueCategories
                                                    : serviceCategories
                                                ).map((cat) => (
                                                    <option
                                                        key={cat.id}
                                                        value={cat.name}
                                                    />
                                                ))}
                                            </datalist>
                                        </span>
                                    </label>

                                    <button
                                        className={`${navyButton} min-h-16 gap-2 px-6`}
                                        type="submit"
                                    >
                                        <Search aria-hidden="true" size={18} />
                                        Find help
                                    </button>
                                </div>
                            </form>

                            {searchMessage ? (
                                <p
                                    className="mt-3 rounded-xl border border-[#C6A56B]/25 bg-[#C6A56B]/10 px-4 py-3 text-sm leading-6 text-[#576561]"
                                    role="status"
                                >
                                    {searchMessage}
                                </p>
                            ) : null}

                            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                                <a className={primaryButton} href="#services">
                                    Explore services
                                </a>
                                <a
                                    className={outlineButton}
                                    href="#post-requirement"
                                >
                                    Post your requirement
                                </a>
                            </div>

                            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-[#101F30]/10 pt-6">
                                <div>
                                    <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#83918D]">
                                        Categories
                                    </dt>
                                    <dd className="mt-1 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-bold text-[#101F30]">
                                        7
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#83918D]">
                                        Launch hubs
                                    </dt>
                                    <dd className="mt-1 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-bold text-[#101F30]">
                                        2
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#83918D]">
                                        Radius tiers
                                    </dt>
                                    <dd className="mt-1 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-bold text-[#101F30]">
                                        3
                                    </dd>
                                </div>
                            </dl>
                        </div>

                        <div className="relative mx-auto w-full max-w-[36rem] lg:max-w-none">
                            <div className="absolute -left-5 -top-5 -z-10 h-1/2 w-1/2 rounded-tl-[4rem] border-l border-t border-[#C6A56B]" />
                            <div className="overflow-hidden rounded-[2.25rem] rounded-br-[7rem] bg-[#101F30] shadow-[0_30px_70px_rgba(10,20,32,0.3)]">
                                <img
                                    className="aspect-[0.93] w-full object-cover object-center opacity-90"
                                    src={getMediaUrl("landing_hero", heroImage)}
                                    alt="Skilled electrician working carefully with professional tools"
                                    width="600"
                                    height="645"
                                    fetchPriority="high"
                                />
                                <div className="absolute inset-0 rounded-[2.25rem] rounded-br-[7rem] bg-gradient-to-t from-[#0A1420]/45 via-transparent to-transparent" />
                            </div>

                            <div className="absolute -left-4 bottom-16 max-w-[15rem] rounded-2xl border border-white/65 bg-white/92 p-4 shadow-[0_18px_40px_rgba(16,31,48,0.18)] backdrop-blur sm:-left-10 sm:p-5">
                                <div className="flex items-start gap-3">
                                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#C6A56B]/15 text-[#9E7F46]">
                                        <ShieldCheck
                                            aria-hidden="true"
                                            size={21}
                                        />
                                    </span>
                                    <div>
                                        <p className="text-sm font-extrabold text-[#101F30]">
                                            Verified status is explicit
                                        </p>
                                        <p className="mt-1 text-xs leading-5 text-[#697B76]">
                                            Verification and availability are
                                            shown separately.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="absolute -right-2 top-12 rounded-full border border-[#C6A56B]/30 bg-[#101F30]/92 px-4 py-2 text-xs font-bold text-[#F8F6F1] shadow-xl backdrop-blur sm:-right-6">
                                <span className="inline-flex items-center gap-2">
                                    <Sparkles
                                        className="text-[#C6A56B]"
                                        aria-hidden="true"
                                        size={15}
                                    />
                                    Local-first marketplace
                                </span>
                            </div>
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="bg-white py-20 sm:py-28"
                    id="services"
                    aria-labelledby="services-title"
                >
                    <div className="mx-auto w-full max-w-[82.5rem] px-5 sm:px-8">
                        <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
                            <div>
                                <p className={eyebrowClass}>
                                    MVP service catalogue
                                </p>
                                <h2
                                    className={sectionTitleClass}
                                    id="services-title"
                                >
                                    Expert help for every need.
                                </h2>
                                <p className="mt-5 max-w-2xl text-base leading-7 text-[#576561] sm:text-lg">
                                    These seven Admin-managed categories are the
                                    confirmed starting catalogue. Each category
                                    can contain subcategories and individual
                                    services.
                                </p>
                            </div>
                            <a
                                className={outlineButton}
                                href="#post-requirement"
                            >
                                Need multiple workers?
                            </a>
                        </div>

                        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {serviceCategories.map((service) => (
                                <article
                                    className="group flex flex-col overflow-hidden rounded-[1.4rem] border border-[#101F30]/8 bg-[#FAF8F5] shadow-[0_10px_30px_rgba(16,31,48,0.06)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_20px_45px_rgba(16,31,48,0.12)]"
                                    id={`service-${service.id}`}
                                    key={service.id}
                                >
                                    <div className="relative h-56 w-full overflow-hidden bg-[#E9E5DD]">
                                        <img
                                            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                                            src={getMediaUrl(service.id, service.image)}
                                            alt={service.imageAlt}
                                            loading="lazy"
                                            referrerPolicy="no-referrer"
                                        />
                                        <span className="absolute left-4 top-4 rounded-full border border-white/50 bg-white/90 px-3 py-1.5 text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-[#101F30] backdrop-blur">
                                            {service.badge}
                                        </span>
                                    </div>
                                    <div className="flex flex-1 flex-col p-6 sm:p-7">
                                        <h3 className="font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold text-[#101F30]">
                                            {service.name}
                                        </h3>
                                        <p className="mt-3 text-sm leading-6 text-[#576561]">
                                            {service.description}
                                        </p>
                                        <div className="mt-auto flex items-center justify-between gap-4 pt-6">
                                            <span className="text-xs font-bold uppercase tracking-[0.12em] text-[#9E7F46]">
                                                Catalogue category
                                            </span>
                                            <button
                                                className="rounded-full border border-[#101F30]/15 px-4 py-2 text-xs font-bold text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                                type="button"
                                                onClick={() => {
                                                    setProviderFilter(
                                                        service.id
                                                    );
                                                    document
                                                        .getElementById(
                                                            "professionals"
                                                        )
                                                        ?.scrollIntoView({
                                                            behavior: "smooth",
                                                        });
                                                }}
                                            >
                                                Find professionals
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="relative overflow-hidden bg-[#101F30] py-20 text-[#F8F6F1] sm:py-28"
                    id="how-it-works"
                    aria-labelledby="how-title"
                >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(198,165,107,0.18),transparent_34%)]" />
                    <div className="relative mx-auto w-full max-w-[82.5rem] px-5 sm:px-8">
                        <div className="mx-auto max-w-3xl text-center">
                            <p
                                className={`${eyebrowClass} text-[#E0C797] before:bg-[#C6A56B]`}
                            >
                                How it works
                            </p>
                            <h2
                                className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-tight sm:text-5xl"
                                id="how-title"
                            >
                                From need to done. Beautifully simple.
                            </h2>
                            <p className="mt-5 text-base leading-7 text-[#B3C1BD] sm:text-lg">
                                A focused customer journey designed for mobile
                                screens and weak-connectivity conditions.
                            </p>
                        </div>

                        <ol className="mt-14 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
                            {steps.map((step, index) => {
                                const Icon = step.icon;
                                return (
                                    <li
                                        className="relative rounded-[1.4rem] border border-white/10 bg-white/[0.045] p-7 backdrop-blur-sm"
                                        key={step.title}
                                    >
                                        <span className="absolute right-6 top-5 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold text-white/10">
                                            {String(index + 1).padStart(2, "0")}
                                        </span>
                                        <span className="grid size-12 place-items-center rounded-full bg-[#C6A56B] text-[#101F30]">
                                            <Icon
                                                aria-hidden="true"
                                                size={22}
                                            />
                                        </span>
                                        <h3 className="mt-6 font-['Cormorant_Garamond',Georgia,serif] text-2xl font-semibold">
                                            {step.title}
                                        </h3>
                                        <p className="mt-3 text-sm leading-6 text-[#B3C1BD]">
                                            {step.description}
                                        </p>
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="bg-[#F8F6F1] py-20 sm:py-28"
                    id="professionals"
                    aria-labelledby="professionals-title"
                >
                    <div className="mx-auto w-full max-w-[82.5rem] px-5 sm:px-8">
                        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
                            <div>
                                <p className={eyebrowClass}>
                                    Provider discovery
                                </p>
                                <h2
                                    className={sectionTitleClass}
                                    id="professionals-title"
                                >
                                    Skilled professionals. Closer than you
                                    think.
                                </h2>
                                <p className="mt-5 max-w-xl text-base leading-7 text-[#576561] sm:text-lg">
                                    Public profiles will show verification,
                                    availability, distance, skills, experience,
                                    rating and basic pricing as separate,
                                    understandable facts.
                                </p>
                            </div>
                            <div
                                className="flex flex-wrap gap-2 lg:justify-end"
                                aria-label="Provider category filter"
                            >
                                <button
                                    className={`rounded-full border px-4 py-2.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] ${providerFilter === "all" ? "border-[#101F30] bg-[#101F30] text-white" : "border-[#101F30]/15 bg-white text-[#576561] hover:border-[#C6A56B]"}`}
                                    type="button"
                                    onClick={() => setProviderFilter("all")}
                                >
                                    All services
                                </button>
                                {serviceCategories.map((service) => (
                                    <button
                                        className={`rounded-full border px-4 py-2.5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] ${providerFilter === service.id ? "border-[#101F30] bg-[#101F30] text-white" : "border-[#101F30]/15 bg-white text-[#576561] hover:border-[#C6A56B]"}`}
                                        type="button"
                                        key={service.id}
                                        onClick={() =>
                                            setProviderFilter(service.id)
                                        }
                                    >
                                        {service.shortName}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="mt-12 overflow-hidden rounded-[2rem] border border-[#101F30]/10 bg-white shadow-[0_16px_40px_rgba(16,31,48,0.08)]">
                            <div className="grid lg:grid-cols-[1.15fr_0.85fr]">
                                <div className="flex min-h-[25rem] flex-col justify-center p-8 sm:p-12 lg:p-16">
                                    <span className="grid size-14 place-items-center rounded-full bg-[#C6A56B]/15 text-[#9E7F46]">
                                        <Users aria-hidden="true" size={26} />
                                    </span>
                                    <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.16em] text-[#9E7F46]">
                                        Launch-state directory
                                    </p>
                                    <h3 className="mt-3 max-w-xl font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-tight text-[#101F30]">
                                        Verified provider profiles will appear
                                        here after onboarding.
                                    </h3>
                                    <p className="mt-5 max-w-2xl text-base leading-7 text-[#576561]">
                                        {providerFilter === "all"
                                            ? "No production provider records are connected yet. This avoids presenting demonstration names, ratings or completed-job counts as real marketplace data."
                                            : `${serviceCategories.find((service) => service.id === providerFilter)?.name ?? "Selected service"} profiles will be shown only after Admin verification and API integration.`}
                                    </p>
                                    <button
                                        className={`${navyButton} mt-7 w-fit`}
                                        type="button"
                                        onClick={openPortalNotice}
                                    >
                                        View portal availability
                                    </button>
                                </div>

                                <div className="grid content-center gap-4 bg-[#101F30] p-7 text-white sm:p-10">
                                    {[
                                        [
                                            BadgeCheck,
                                            "Verification",
                                            "Only Admin-approved providers can be listed.",
                                        ],
                                        [
                                            Clock3,
                                            "Availability",
                                            "Shown independently from verification status.",
                                        ],
                                        [
                                            Compass,
                                            "Why this match",
                                            "Distance, skill, availability and experience can be explained.",
                                        ],
                                        [
                                            Star,
                                            "Reviews",
                                            "Ratings appear only from eligible completed bookings.",
                                        ],
                                    ].map(([Icon, title, description]) => {
                                        const FeatureIcon = Icon;
                                        return (
                                            <div
                                                className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.045] p-5"
                                                key={String(title)}
                                            >
                                                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#C6A56B] text-[#101F30]">
                                                    <FeatureIcon
                                                        aria-hidden="true"
                                                        size={19}
                                                    />
                                                </span>
                                                <div>
                                                    <h4 className="font-bold text-[#F8F6F1]">
                                                        {String(title)}
                                                    </h4>
                                                    <p className="mt-1 text-sm leading-6 text-[#B3C1BD]">
                                                        {String(description)}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="bg-white py-20 sm:py-28"
                    aria-labelledby="benefits-title"
                >
                    <div className="mx-auto w-full max-w-[82.5rem] px-5 sm:px-8">
                        <div className="mx-auto max-w-3xl text-center">
                            <p className={eyebrowClass}>Built around trust</p>
                            <h2
                                className={sectionTitleClass}
                                id="benefits-title"
                            >
                                One platform. Clear marketplace rules.
                            </h2>
                            <p className="mt-5 text-base leading-7 text-[#576561] sm:text-lg">
                                The landing experience reflects the SRS without
                                promising features or activity that have not yet
                                been implemented.
                            </p>
                        </div>

                        <div className="mt-14 grid gap-px overflow-hidden rounded-[1.75rem] border border-[#E9E5DD] bg-[#E9E5DD] sm:grid-cols-2 lg:grid-cols-3">
                            {platformBenefits.map((benefit) => {
                                const Icon = benefit.icon;
                                return (
                                    <article
                                        className="bg-[#FAF8F5] p-7 sm:p-9"
                                        key={benefit.title}
                                    >
                                        <span className="grid size-12 place-items-center rounded-full border border-[#C6A56B]/30 bg-white text-[#9E7F46]">
                                            <Icon
                                                aria-hidden="true"
                                                size={22}
                                            />
                                        </span>
                                        <h3 className="mt-6 font-['Cormorant_Garamond',Georgia,serif] text-2xl font-semibold text-[#101F30]">
                                            {benefit.title}
                                        </h3>
                                        <p className="mt-3 text-sm leading-6 text-[#576561]">
                                            {benefit.description}
                                        </p>
                                    </article>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="relative overflow-hidden bg-[#697B76] py-20 text-[#F8F6F1] sm:py-28"
                    id="post-requirement"
                    aria-labelledby="manpower-title"
                >
                    <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(16,31,48,0.88),rgba(16,31,48,0.35))]" />
                    <div className="relative mx-auto grid w-full max-w-[82.5rem] gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
                        <div className="lg:sticky lg:top-28">
                            <p className={`${eyebrowClass} text-[#E0C797]`}>
                                Post your requirement
                            </p>
                            <h2
                                className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-[1.08] sm:text-5xl"
                                id="manpower-title"
                            >
                                Need more than one helping hand?
                            </h2>
                            <p className="mt-5 text-base leading-7 text-[#E9E5DD] sm:text-lg">
                                Submit a manpower requirement for Admin to
                                arrange manually. This flow stays separate from
                                automatic service matching and the standard
                                booking commission lifecycle.
                            </p>
                            <ul className="mt-8 space-y-4">
                                {[
                                    "Tell us the work and number of workers",
                                    "Choose location, date and duration",
                                    "Add a budget and clear description",
                                    "Track status after the Admin queue is connected",
                                ].map((item) => (
                                    <li
                                        className="flex items-start gap-3 text-sm leading-6"
                                        key={item}
                                    >
                                        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#C6A56B] text-[#101F30]">
                                            <Check
                                                aria-hidden="true"
                                                size={14}
                                                strokeWidth={3}
                                            />
                                        </span>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <form
                            className="rounded-[1.75rem] bg-[#F8F6F1] p-6 text-[#101F30] shadow-[0_30px_70px_rgba(10,20,32,0.28)] sm:p-9"
                            onSubmit={handleManpowerSubmit}
                        >
                            <div className="flex items-center gap-3">
                                <span className="grid size-11 place-items-center rounded-full bg-[#C6A56B]/15 text-[#9E7F46]">
                                    <HardHat aria-hidden="true" size={22} />
                                </span>
                                <div>
                                    <h3 className="font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold">
                                        Manpower request
                                    </h3>
                                    <p className="text-sm text-[#697B76]">
                                        Required fields are marked with an
                                        asterisk.
                                    </p>
                                </div>
                            </div>

                            <div className="mt-8 grid gap-5 sm:grid-cols-2">
                                <label className="sm:col-span-2">
                                    <span className="text-sm font-bold">
                                        Requirement *
                                    </span>
                                    <input
                                        className="mt-2 min-h-12 w-full rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition placeholder:text-[#83918D] focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        type="text"
                                        name="requirement"
                                        placeholder="e.g. Construction helpers"
                                        autoComplete="off"
                                        required
                                    />
                                </label>

                                <label>
                                    <span className="text-sm font-bold">
                                        Number of workers *
                                    </span>
                                    <input
                                        className="mt-2 min-h-12 w-full rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        type="number"
                                        name="workerCount"
                                        min="1"
                                        max="100"
                                        inputMode="numeric"
                                        required
                                    />
                                </label>

                                <label>
                                    <span className="text-sm font-bold">
                                        Location *
                                    </span>
                                    <select
                                        className="mt-2 min-h-12 w-full appearance-none rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        name="location"
                                        defaultValue=""
                                        required
                                    >
                                        <option value="" disabled>
                                            Select location
                                        </option>
                                        <option value="Dinhata">Dinhata</option>
                                        <option value="Cooch Behar">
                                            Cooch Behar
                                        </option>
                                    </select>
                                </label>

                                <label>
                                    <span className="text-sm font-bold">
                                        Start date *
                                    </span>
                                    <input
                                        className="mt-2 min-h-12 w-full rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        type="date"
                                        name="startDate"
                                        min={today}
                                        required
                                    />
                                </label>

                                <label>
                                    <span className="text-sm font-bold">
                                        Duration *
                                    </span>
                                    <input
                                        className="mt-2 min-h-12 w-full rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition placeholder:text-[#83918D] focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        type="text"
                                        name="duration"
                                        placeholder="e.g. 3 days"
                                        required
                                    />
                                </label>

                                <label>
                                    <span className="text-sm font-bold">
                                        Budget
                                    </span>
                                    <input
                                        className="mt-2 min-h-12 w-full rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition placeholder:text-[#83918D] focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        type="text"
                                        name="budget"
                                        inputMode="decimal"
                                        placeholder="Optional budget in rupees"
                                    />
                                </label>

                                <label className="sm:col-span-2">
                                    <span className="text-sm font-bold">
                                        Description *
                                    </span>
                                    <textarea
                                        className="mt-2 min-h-32 w-full resize-y rounded-xl border border-[#101F30]/15 bg-white px-4 py-3 text-base outline-none transition placeholder:text-[#83918D] focus:border-[#C6A56B] focus:ring-3 focus:ring-[#C6A56B]/15"
                                        name="description"
                                        placeholder="Describe the work, skills needed and any site details."
                                        required
                                    />
                                </label>
                            </div>

                            <p className="mt-5 rounded-xl bg-[#E9E5DD]/55 px-4 py-3 text-xs leading-5 text-[#576561]">
                                This implementation preview does not transmit or
                                store form data. Submission will be enabled only
                                after authentication, consent and the Admin
                                queue are connected.
                            </p>
                            <button
                                className={`${navyButton} mt-5 w-full`}
                                type="submit"
                            >
                                Check submission availability
                            </button>
                        </form>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="bg-[#101F30] py-20 text-[#F8F6F1] sm:py-28"
                    id="become-provider"
                    aria-labelledby="provider-title"
                >
                    <div className="mx-auto w-full max-w-[82.5rem] px-5 sm:px-8">
                        <div className="mx-auto max-w-3xl text-center">
                            <p className={`${eyebrowClass} text-[#E0C797]`}>
                                For service professionals
                            </p>
                            <h2
                                className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-tight sm:text-5xl"
                                id="provider-title"
                            >
                                Your skills deserve more opportunities.
                            </h2>
                            <p className="mt-5 text-base leading-7 text-[#B3C1BD] sm:text-lg">
                                Provider onboarding follows a verification-first
                                workflow. Availability does not replace Admin
                                approval, and KYC records remain private.
                            </p>
                        </div>

                        <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {providerSteps.map((step, index) => (
                                <li
                                    className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.045] p-5"
                                    key={step}
                                >
                                    <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#C6A56B]/40 font-['Cormorant_Garamond',Georgia,serif] text-xl font-bold text-[#E0C797]">
                                        {index + 1}
                                    </span>
                                    <span className="text-sm font-bold leading-6">
                                        {step}
                                    </span>
                                </li>
                            ))}
                        </ol>

                        <div className="mt-12 flex flex-col items-center justify-between gap-6 rounded-[1.75rem] border border-[#C6A56B]/25 bg-[#C6A56B]/10 p-7 text-center sm:p-9 lg:flex-row lg:text-left">
                            <div>
                                <h3 className="font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold">
                                    Ready to prepare your provider profile?
                                </h3>
                                <p className="mt-2 text-sm leading-6 text-[#B3C1BD]">
                                    Prepare your profile now. Secure submission
                                    will activate after OTP and private document
                                    storage are connected.
                                </p>
                            </div>
                            <a
                                className={`${primaryButton} shrink-0`}
                                href="/register"
                            >
                                Prepare provider profile
                            </a>
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="bg-[#F8F6F1] py-20 sm:py-28"
                    id="locations"
                    aria-labelledby="locations-title"
                >
                    <div className="mx-auto w-full max-w-[82.5rem] px-5 sm:px-8">
                        <div className="mx-auto max-w-3xl text-center">
                            <p className={eyebrowClass}>
                                Confirmed MVP locations
                            </p>
                            <h2
                                className={sectionTitleClass}
                                id="locations-title"
                            >
                                Starting local. Growing through configuration.
                            </h2>
                            <p className="mt-5 text-base leading-7 text-[#576561] sm:text-lg">
                                Dinhata and Cooch Behar are the approved launch
                                areas. Admin can activate future locations
                                without a code change.
                            </p>
                        </div>

                        <div className="mt-12 grid gap-6 md:grid-cols-2">
                            {[
                                [
                                    "Dinhata",
                                    "Initial supported service area and local operations hub.",
                                ],
                                [
                                    "Cooch Behar",
                                    "Initial supported city area for customers and providers.",
                                ],
                            ].map(([name, description], index) => (
                                <article
                                    className="group relative min-h-80 overflow-hidden rounded-[2rem] bg-[#101F30] p-8 text-[#F8F6F1] shadow-[0_18px_45px_rgba(16,31,48,0.14)] sm:p-10"
                                    key={name}
                                >
                                    <div
                                        className={`absolute inset-0 opacity-55 ${index === 0 ? "bg-[radial-gradient(circle_at_75%_20%,rgba(198,165,107,0.75),transparent_35%),linear-gradient(135deg,#182C43,#0A1420)]" : "bg-[radial-gradient(circle_at_20%_80%,rgba(105,123,118,0.9),transparent_38%),linear-gradient(135deg,#1E344F,#0A1420)]"}`}
                                    />
                                    <div className="relative flex h-full flex-col justify-between">
                                        <span className="grid size-12 place-items-center rounded-full border border-white/20 bg-white/10 text-[#E0C797] backdrop-blur">
                                            <MapPin
                                                aria-hidden="true"
                                                size={23}
                                            />
                                        </span>
                                        <div className="mt-24">
                                            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E0C797]">
                                                Active at MVP launch
                                            </p>
                                            <h3 className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold">
                                                {name}
                                            </h3>
                                            <p className="mt-3 max-w-md text-sm leading-6 text-[#E9E5DD]">
                                                {description}
                                            </p>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section
                    className="bg-white py-20 sm:py-28"
                    id="faq"
                    aria-labelledby="faq-title"
                >
                    <div className="mx-auto grid w-full max-w-[82.5rem] gap-12 px-5 sm:px-8 lg:grid-cols-[0.65fr_1.35fr]">
                        <div>
                            <p className={eyebrowClass}>Useful answers</p>
                            <h2 className={sectionTitleClass} id="faq-title">
                                Frequently asked questions.
                            </h2>
                            <p className="mt-5 text-base leading-7 text-[#576561]">
                                These answers reflect the approved MVP SRS and
                                avoid making unconfirmed commercial or
                                operational promises.
                            </p>
                        </div>

                        <div className="divide-y divide-[#101F30]/10 border-y border-[#101F30]/10">
                            {faqItems.map((item, index) => {
                                const isOpen = openFaq === index;
                                const panelId = `faq-panel-${index}`;
                                return (
                                    <article key={item.question}>
                                        <h3>
                                            <button
                                                className="flex w-full items-center justify-between gap-6 py-6 text-left font-['Cormorant_Garamond',Georgia,serif] text-2xl font-semibold text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                                type="button"
                                                onClick={() =>
                                                    setOpenFaq(
                                                        isOpen ? null : index
                                                    )
                                                }
                                                aria-expanded={isOpen}
                                                aria-controls={panelId}
                                            >
                                                <span>{item.question}</span>
                                                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-[#101F30]/15 text-[#9E7F46]">
                                                    {isOpen ? (
                                                        <Minus
                                                            aria-hidden="true"
                                                            size={17}
                                                        />
                                                    ) : (
                                                        <span
                                                            className="text-xl leading-none"
                                                            aria-hidden="true"
                                                        >
                                                            +
                                                        </span>
                                                    )}
                                                </span>
                                            </button>
                                        </h3>
                                        {isOpen ? (
                                            <div
                                                className="pb-7 pr-12 text-base leading-7 text-[#576561]"
                                                id={panelId}
                                            >
                                                {item.answer}
                                            </div>
                                        ) : null}
                                    </article>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}

                <section className="relative overflow-hidden bg-[#101F30] py-20 text-center text-[#F8F6F1] sm:py-24">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(198,165,107,0.2),transparent_42%)]" />
                    <div className="relative mx-auto max-w-4xl px-5 sm:px-8">
                        <p className={`${eyebrowClass} text-[#E0C797]`}>
                            Begin with the catalogue
                        </p>
                        <h2 className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-semibold leading-tight sm:text-6xl">
                            Whatever needs doing, start here.
                        </h2>
                        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#B3C1BD] sm:text-lg">
                            Explore the approved services or prepare a manpower
                            requirement while the authenticated marketplace
                            workflows are being implemented.
                        </p>
                        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                            <a className={primaryButton} href="#services">
                                Find a service
                            </a>
                            <a
                                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 px-7 py-3 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:border-[#C6A56B] hover:text-[#E0C797] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#C6A56B]"
                                href="/register"
                            >
                                Become a provider
                            </a>
                        </div>
                    </div>
                </section>

                {hasSearchedNearby && confirmedLocation ? (
                    <NearbyProvidersMapSection
                        confirmedLocation={confirmedLocation}
                        serviceQuery={serviceQuery}
                        radiusKm={radiusKm}
                        onRadiusChange={handleRadiusChange}
                        onChangeLocationClick={() => setShowLocationModal(true)}
                        providers={nearbyProviders}
                        loading={nearbyLoading}
                        error={nearbyError}
                        onRetry={() =>
                            void executeNearbySearch(
                                confirmedLocation,
                                radiusKm,
                                serviceQuery
                            )
                        }
                        onBookProvider={handleBookProvider}
                    />
                ) : null}
            </main>

            <LandingFooter onOpenLegalNotice={openLegalNotice} />
            <StatusDialog
                content={dialogContent}
                onClose={() => setDialogContent(null)}
            />

            {/* Google Maps Location Picker Modal */}
            {showLocationModal && (
                <div
                    className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0A1420]/70 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="landing-location-modal-title"
                >
                    <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#101F30]/12 bg-white p-5 shadow-2xl sm:p-7">
                        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#101F30]/10 pb-3">
                            <div>
                                <h3
                                    id="landing-location-modal-title"
                                    className="font-['Cormorant_Garamond',Georgia,serif] text-2xl font-bold text-[#101F30]"
                                >
                                    Select Your Service Location
                                </h3>
                                <p className="text-xs text-[#576561]">
                                    Search an address, drop a pin, or use your current GPS location to discover serviceable organizations nearby.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowLocationModal(false)}
                                aria-label="Close location picker"
                                className="grid size-9 place-items-center rounded-full border border-[#101F30]/15 text-[#101F30] hover:bg-[#F2EFE9]"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <GoogleMapsLocationPicker
                            initialLatitude={confirmedLocation?.latitude}
                            initialLongitude={confirmedLocation?.longitude}
                            initialAddress={confirmedLocation?.formattedAddress}
                            initialCity={confirmedLocation?.city}
                            initialPinCode={confirmedLocation?.pinCode}
                            initialPlaceId={confirmedLocation?.placeId}
                            onClose={() => setShowLocationModal(false)}
                            onConfirmLocation={(loc: ConfirmedGoogleLocation) => {
                                setConfirmedLocation(loc);
                                setShowLocationModal(false);
                                setSearchMessage("");
                                if (hasSearchedNearby) {
                                    void executeNearbySearch(
                                        loc,
                                        radiusKm,
                                        serviceQuery
                                    );
                                }
                            }}
                        />
                    </div>
                </div>
            )}

            {/* Guest Auth Guard Modal for Book Now */}
            {authModalProvider && (
                <div
                    className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0A1420]/70 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="booking-auth-modal-title"
                >
                    <div className="w-full max-w-md rounded-3xl border border-[#101F30]/12 bg-white p-6 shadow-2xl sm:p-7">
                        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8A6B35]">
                            Continue Your Booking
                        </p>
                        <h3
                            id="booking-auth-modal-title"
                            className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-3xl font-semibold text-[#101F30]"
                        >
                            Sign in to book {authModalProvider.organizationName}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#576561]">
                            Your selected organization, service (
                            <strong>
                                {serviceQuery.trim() ||
                                    authModalProvider.primaryCategory}
                            </strong>
                            ), and location are saved. Sign in or create a Customer
                            account to complete your booking request.
                        </p>

                        <div className="mt-6 flex flex-col gap-2.5">
                            <button
                                type="button"
                                onClick={() => navigate("/login?intent=booking")}
                                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white transition hover:bg-[#1B314A] hover:text-[#C6A56B]"
                            >
                                Sign In as Customer
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    navigate("/register/customer?intent=booking")
                                }
                                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#C6A56B] bg-[#FFFBF2] px-6 text-sm font-extrabold text-[#101F30] transition hover:bg-[#F7EEDB]"
                            >
                                Create Customer Account
                            </button>
                            <button
                                type="button"
                                onClick={() => setAuthModalProvider(null)}
                                className="mt-1 inline-flex min-h-10 items-center justify-center rounded-full text-xs font-bold text-[#576561] hover:text-[#101F30]"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Non-Customer Role Guard Modal */}
            {roleBlockProvider && currentUser && (
                <div
                    className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0A1420]/70 p-4 backdrop-blur-xs"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="role-block-modal-title"
                >
                    <div className="w-full max-w-md rounded-3xl border border-[#101F30]/12 bg-white p-6 shadow-2xl sm:p-7">
                        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A93636]">
                            Customer Account Required
                        </p>
                        <h3
                            id="role-block-modal-title"
                            className="mt-2 font-['Cormorant_Garamond',Georgia,serif] text-2xl font-semibold text-[#101F30]"
                        >
                            You are signed in as {currentUser.role}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#576561]">
                            Only Customer accounts can book services with{" "}
                            <strong>{roleBlockProvider.organizationName}</strong>.
                            Sign out and sign in with a Customer account to continue
                            your saved booking.
                        </p>
                        <div className="mt-6 flex flex-col gap-2.5">
                            <button
                                type="button"
                                onClick={async () => {
                                    try {
                                        await logout();
                                    } catch {
                                        // best effort
                                    }
                                    setCurrentUser(null);
                                    setRoleBlockProvider(null);
                                    navigate("/login?intent=booking");
                                }}
                                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#101F30] px-6 text-sm font-extrabold text-white transition hover:bg-[#1B314A]"
                            >
                                Switch to Customer Account
                            </button>
                            <button
                                type="button"
                                onClick={() => setRoleBlockProvider(null)}
                                className="inline-flex min-h-10 items-center justify-center rounded-full text-xs font-bold text-[#576561] hover:text-[#101F30]"
                            >
                                Keep Current Session
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
