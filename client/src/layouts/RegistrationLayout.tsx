import { ArrowLeft, MapPin, ShieldCheck, Sparkles, Star } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import heroImage from "../assets/landing/nexora-hero.jpg";
import { BrandLogo } from "../components/BrandLogo";
import { useMediaManifest } from "../services/mediaService";

type RegistrationLayoutProps = {
    children: ReactNode;
    brandEyebrow?: string;
    brandHeading?: string;
    brandAccent?: string;
    brandDescription?: string;
    securityLabel?: string;
};

export function RegistrationLayout({
    children,
    brandEyebrow = "The NEXORA Experience",
    brandHeading = "New Beginnings.",
    brandAccent = "Better Connections.",
    brandDescription = "Join a smarter way to discover local expertise, build meaningful connections, and make everyday services effortless.",
    securityLabel = "Secure email verification",
}: RegistrationLayoutProps) {
    const { getMediaUrl } = useMediaManifest();
    const resolvedHeroImage = getMediaUrl("landing_hero", heroImage);

    return (
        <div className="min-h-screen bg-[#F8F6F1] font-['Manrope',system-ui,sans-serif] text-[#101F30] antialiased selection:bg-[#C6A56B] selection:text-[#101F30] lg:grid lg:grid-cols-[44%_56%] xl:grid-cols-[42%_58%]">
            <a
                className="fixed left-4 top-3 z-[80] -translate-y-24 rounded-full bg-[#101F30] px-5 py-3 text-sm font-bold text-white transition duration-300 focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-[#C6A56B]"
                href="#auth-main"
            >
                Skip to main content
            </a>

            {/* Left Brand Panel (Desktop Sticky) */}
            <aside className="relative hidden min-h-screen overflow-hidden bg-[#101F30] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between">
                <img
                    className="absolute inset-0 h-full w-full object-cover object-[58%_center] opacity-85 transition duration-1000"
                    src={resolvedHeroImage}
                    alt="NEXORA professional service atmosphere"
                    width="1200"
                    height="1280"
                />
                {/* Refined luxury vignette overlay - reduced opacity to let image details show through clearly */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#09131F]/45 via-[#09131F]/30 to-[#0A1420]/92" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(198,165,107,0.22),transparent_55%)]" />
                <div className="absolute inset-0 opacity-10 [background-image:linear-gradient(rgba(255,255,255,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />

                {/* Top Brand Bar */}
                <div className="relative z-10 flex items-center justify-between p-8 xl:p-12">
                    <BrandLogo inverse href="/" />
                    <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#E0C797] backdrop-blur-md">
                        <Sparkles
                            aria-hidden="true"
                            size={14}
                            className="text-[#C6A56B]"
                        />
                        <span>Verified Network</span>
                    </div>
                </div>

                {/* Center / Bottom Editorial Content */}
                <div className="relative z-10 px-8 pb-10 xl:px-12 xl:pb-14">
                    <div className="inline-flex items-center gap-2.5 rounded-full border border-[#C6A56B]/30 bg-[#C6A56B]/10 px-3.5 py-1 text-[0.6875rem] font-extrabold uppercase tracking-[0.2em] text-[#E0C797]">
                        <span className="size-1.5 rounded-full bg-[#C6A56B]" />
                        {brandEyebrow}
                    </div>

                    <h1 className="mt-5 font-['Cormorant_Garamond',Georgia,serif] text-4xl xl:text-5xl font-semibold leading-[1.08] tracking-[-0.025em] text-white">
                        {brandHeading}{" "}
                        <span className="block font-normal italic text-[#E0C797]">
                            {brandAccent}
                        </span>
                    </h1>

                    <p className="mt-5 max-w-md text-sm xl:text-base leading-relaxed text-[#D5DDDA]/90">
                        {brandDescription}
                    </p>

                    {/* Trust Pillar Cards */}
                    <div className="mt-8 grid gap-3 border-t border-white/12 pt-6 sm:grid-cols-2">
                        <div className="flex items-start gap-3 rounded-xl border border-white/5 bg-white/5 p-3 backdrop-blur-xs">
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#C6A56B]/20 text-[#C6A56B]">
                                <MapPin aria-hidden="true" size={16} />
                            </span>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                                    Local Expertise
                                </h4>
                                <p className="mt-0.5 text-xs leading-5 text-[#B3C1BD]">
                                    Connecting vetted talent across India.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3 rounded-xl border border-white/5 bg-white/5 p-3 backdrop-blur-xs">
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#C6A56B]/20 text-[#C6A56B]">
                                <ShieldCheck aria-hidden="true" size={16} />
                            </span>
                            <div>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                                    Admin Verified
                                </h4>
                                <p className="mt-0.5 text-xs leading-5 text-[#B3C1BD]">
                                    Stringent multi-tier credential checks.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Right Main Form Container */}
            <main
                className="min-w-0 flex flex-col justify-between"
                id="auth-main"
            >
                {/* Sub-header navigation */}
                <div className="border-b border-[#101F30]/6 px-4 py-3 sm:px-8 sm:py-4 lg:border-0 lg:px-10 lg:pt-8 xl:px-14">
                    <div className="mx-auto flex max-w-[34rem] xl:max-w-[36rem] items-center justify-between gap-4">
                        <Link
                            className="group inline-flex min-h-10 items-center gap-2 rounded-full border border-[#101F30]/10 bg-white/80 px-3.5 py-1.5 text-xs font-bold text-[#576561] shadow-2xs transition hover:border-[#C6A56B] hover:bg-white hover:text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                            to="/"
                        >
                            <ArrowLeft
                                aria-hidden="true"
                                size={14}
                                className="transition-transform group-hover:-translate-x-0.5"
                            />
                            <span>Return to Home</span>
                        </Link>
                        <div className="lg:hidden">
                            <BrandLogo href="/" />
                        </div>
                    </div>
                </div>

                {/* Form Body */}
                <div className="flex-1 px-4 pb-12 pt-6 sm:px-8 sm:pb-16 lg:px-10 lg:pt-4 xl:px-14">
                    <div className="mx-auto w-full max-w-[34rem] xl:max-w-[36rem]">
                        {children}
                    </div>
                </div>

                {/* Subtle Legal & Security Footer */}
                <footer className="border-t border-[#101F30]/6 px-4 py-4 text-center text-xs text-[#83918D]">
                    <div className="mx-auto max-w-[34rem] xl:max-w-[36rem] flex flex-wrap items-center justify-between gap-2">
                        <span>
                            © {new Date().getFullYear()} NEXORA Services &amp;
                            Manpower.
                        </span>
                        <span className="flex items-center gap-1 text-[#697B76]">
                            <Star size={12} className="text-[#C6A56B]" />{" "}
                            {securityLabel}
                        </span>
                    </div>
                </footer>
            </main>
        </div>
    );
}
