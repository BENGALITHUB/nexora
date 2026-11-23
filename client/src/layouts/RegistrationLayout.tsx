import { ArrowLeft, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import heroImage from "../assets/landing/nexora-hero.jpg";
import { BrandLogo } from "../components/BrandLogo";

type RegistrationLayoutProps = {
    children: ReactNode;
    brandEyebrow?: string;
    brandHeading?: string;
    brandAccent?: string;
    brandDescription?: string;
};

export function RegistrationLayout({
    children,
    brandEyebrow = "The NEXORA Experience",
    brandHeading = "New Beginnings.",
    brandAccent = "Better Connections.",
    brandDescription = "Join a smarter way to discover local expertise, build meaningful connections, and make everyday services effortless.",
}: RegistrationLayoutProps) {
    return (
        <div className="min-h-screen bg-[#F8F6F1] font-['Manrope',system-ui,sans-serif] text-[#101F30] antialiased selection:bg-[#C6A56B] selection:text-[#101F30] lg:grid lg:grid-cols-[46%_54%]">
            <a
                className="fixed left-4 top-3 z-[80] -translate-y-24 rounded-full bg-[#101F30] px-5 py-3 text-sm font-bold text-white transition focus:translate-y-0 focus:outline-2 focus:outline-offset-2 focus:outline-[#C6A56B]"
                href="#auth-main"
            >
                Skip to main content
            </a>

            <aside className="relative hidden min-h-screen overflow-hidden bg-[#101F30] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-between">
                <img
                    className="absolute inset-0 h-full w-full object-cover object-[58%_center] opacity-65"
                    src={heroImage}
                    alt=""
                    width="1200"
                    height="1280"
                />
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,19,31,0.48)_0%,rgba(9,19,31,0.72)_52%,rgba(9,19,31,0.97)_100%)]" />
                <div className="absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(to_bottom,black,transparent_78%)]" />

                <div className="relative z-10 flex items-start justify-between p-10 xl:p-14">
                    <BrandLogo inverse href="/" />
                    <span className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/10 text-[#E0C797] backdrop-blur">
                        <Sparkles aria-hidden="true" size={20} />
                    </span>
                </div>

                <div className="relative z-10 px-10 pb-12 xl:px-14 xl:pb-16">
                    <p className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.2em] text-[#E0C797] before:h-px before:w-8 before:bg-[#C6A56B]">
                        {brandEyebrow}
                    </p>
                    <h1 className="mt-6 max-w-xl font-['Cormorant_Garamond',Georgia,serif] text-[clamp(3.4rem,5.2vw,5.7rem)] font-semibold leading-[0.94] tracking-[-0.035em] text-white">
                        {brandHeading}
                        <span className="mt-2 block italic text-[#E0C797]">
                            {brandAccent}
                        </span>
                    </h1>
                    <p className="mt-7 max-w-lg text-lg leading-8 text-[#D5DDDA]">
                        {brandDescription}
                    </p>

                    <div className="mt-10 grid max-w-xl gap-3 border-t border-white/15 pt-6 sm:grid-cols-2">
                        <div className="flex items-start gap-3">
                            <MapPin
                                className="mt-0.5 shrink-0 text-[#C6A56B]"
                                aria-hidden="true"
                                size={18}
                            />
                            <p className="text-sm leading-6 text-[#D5DDDA]">
                                Designed for local service connections across
                                India.
                            </p>
                        </div>
                        <div className="flex items-start gap-3">
                            <ShieldCheck
                                className="mt-0.5 shrink-0 text-[#C6A56B]"
                                aria-hidden="true"
                                size={18}
                            />
                            <p className="text-sm leading-6 text-[#D5DDDA]">
                                Provider access follows an Admin-led
                                verification process.
                            </p>
                        </div>
                    </div>
                </div>
            </aside>

            <main className="min-w-0" id="auth-main">
                <div className="border-b border-[#101F30]/8 px-5 py-4 sm:px-8 lg:border-0 lg:px-10 lg:pt-8 xl:px-16">
                    <div className="mx-auto flex max-w-[39rem] items-center justify-between gap-4">
                        <Link
                            className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-bold text-[#576561] transition hover:text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                            to="/"
                        >
                            <ArrowLeft aria-hidden="true" size={17} />
                            Back to Home
                        </Link>
                        <div className="lg:hidden">
                            <BrandLogo href="/" />
                        </div>
                    </div>
                </div>
                <div className="px-5 pb-12 pt-8 sm:px-8 sm:pb-16 lg:px-10 lg:pt-5 xl:px-16">
                    <div className="mx-auto w-full max-w-[39rem]">
                        {children}
                    </div>
                </div>
            </main>
        </div>
    );
}
