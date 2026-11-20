import { Mail, MapPin } from "lucide-react";
import {
    navigationItems,
    serviceCategories,
} from "../features/landing/landingContent";
import { BrandLogo } from "./BrandLogo";

type LandingFooterProps = {
    onOpenLegalNotice: (title: string) => void;
};

export function LandingFooter({ onOpenLegalNotice }: LandingFooterProps) {
    return (
        <footer className="bg-[#0A1420] text-[#B3C1BD]">
            <div className="mx-auto w-full max-w-[82.5rem] px-5 py-16 sm:px-8 lg:py-20">
                <div className="grid gap-12 border-b border-white/10 pb-14 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1.1fr]">
                    <div>
                        <BrandLogo inverse />
                        <p className="mt-6 max-w-sm text-base leading-7">
                            A location-based marketplace being built to connect
                            customers with verified local service professionals
                            and manually arranged manpower in Dinhata and Cooch
                            Behar.
                        </p>
                        <p className="mt-5 inline-flex rounded-full border border-[#C6A56B]/25 bg-[#C6A56B]/10 px-4 py-2 text-sm font-semibold text-[#E0C797]">
                            MVP implementation in progress
                        </p>
                    </div>

                    <div>
                        <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-[#F8F6F1]">
                            Service categories
                        </h2>
                        <ul className="mt-5 space-y-3">
                            {serviceCategories.map((service) => (
                                <li key={service.id}>
                                    <a
                                        className="text-sm transition hover:text-[#C6A56B] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                        href={`#service-${service.id}`}
                                    >
                                        {service.shortName}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-[#F8F6F1]">
                            Explore
                        </h2>
                        <ul className="mt-5 space-y-3">
                            {navigationItems.slice(2).map((item) => (
                                <li key={item.href}>
                                    <a
                                        className="text-sm transition hover:text-[#C6A56B] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                        href={item.href}
                                    >
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-[#F8F6F1]">
                            Launch information
                        </h2>
                        <div className="mt-5 space-y-5 text-sm leading-6">
                            <p className="flex items-start gap-3">
                                <MapPin
                                    className="mt-0.5 shrink-0 text-[#C6A56B]"
                                    aria-hidden="true"
                                    size={18}
                                />
                                <span>
                                    Dinhata and Cooch Behar, West Bengal
                                </span>
                            </p>
                            <p className="flex items-start gap-3">
                                <Mail
                                    className="mt-0.5 shrink-0 text-[#C6A56B]"
                                    aria-hidden="true"
                                    size={18}
                                />
                                <span>
                                    Support contact will be confirmed before
                                    launch.
                                </span>
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-5 pt-7 text-sm md:flex-row md:items-center md:justify-between">
                    <p>© 2026 PROJECT NEXORA. All rights reserved.</p>
                    <div className="flex flex-wrap gap-x-6 gap-y-3">
                        {[
                            "Privacy Policy",
                            "Terms and Conditions",
                            "Refund and Cancellation Policy",
                        ].map((title) => (
                            <button
                                className="text-left transition hover:text-[#C6A56B] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                type="button"
                                key={title}
                                onClick={() => onOpenLegalNotice(title)}
                            >
                                {title}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </footer>
    );
}
