import { Menu, Shield, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { navigationItems } from "../features/landing/landingContent";
import { BrandLogo } from "./BrandLogo";

export function LandingHeader() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    useEffect(() => {
        if (!isMenuOpen) {
            return;
        }

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setIsMenuOpen(false);
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("keydown", handleEscape);
            document.body.style.overflow = originalOverflow;
        };
    }, [isMenuOpen]);

    const closeMenu = () => setIsMenuOpen(false);

    return (
        <>
            <header className="sticky top-0 z-50 border-b border-[#101F30]/8 bg-[#F8F6F1]/90 backdrop-blur-xl">
                <div className="mx-auto flex min-h-20 w-full max-w-[82.5rem] items-center justify-between gap-6 px-5 sm:px-8">
                    <BrandLogo />

                    <nav
                        className="hidden items-center gap-7 xl:flex"
                        aria-label="Primary navigation"
                    >
                        {navigationItems.map((item) => (
                            <a
                                className="relative py-2 text-sm font-semibold text-[#576561] transition after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-center after:scale-x-0 after:bg-[#C6A56B] after:transition-transform hover:text-[#101F30] hover:after:scale-x-100 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C6A56B]"
                                href={item.href}
                                key={item.href}
                            >
                                {item.label}
                            </a>
                        ))}
                    </nav>

                    <div className="flex items-center gap-3">
                        <Link
                            className="hidden min-h-11 items-center gap-2 rounded-full border border-[#101F30]/15 bg-white/60 px-3.5 py-2 text-xs font-bold text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white hover:text-[#9E7F46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] lg:inline-flex"
                            to="/admin/login"
                            title="Access NEXORA Administrative Terminal"
                        >
                            <Shield aria-hidden="true" size={15} className="text-[#C6A56B]" />
                            <span>Admin</span>
                        </Link>
                        <Link
                            className="hidden min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[#101F30] transition hover:text-[#9E7F46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] md:inline-flex"
                            to="/login"
                        >
                            <UserRound aria-hidden="true" size={17} />
                            Login / Register
                        </Link>
                        <a
                            className="hidden min-h-11 items-center justify-center rounded-full bg-[#C6A56B] px-5 py-2.5 text-sm font-bold text-[#101F30] shadow-[0_10px_25px_rgba(198,165,107,0.22)] transition hover:-translate-y-0.5 hover:bg-[#E0C797] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101F30] sm:inline-flex"
                            href="#become-provider"
                        >
                            Become a Provider
                        </a>
                        <button
                            className="grid size-11 place-items-center rounded-full border border-[#101F30]/15 text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] xl:hidden"
                            type="button"
                            onClick={() => setIsMenuOpen(true)}
                            aria-expanded={isMenuOpen}
                            aria-controls="mobile-navigation"
                            aria-label="Open navigation menu"
                        >
                            <Menu aria-hidden="true" size={23} />
                        </button>
                    </div>
                </div>
            </header>

            {isMenuOpen ? (
                <div className="fixed inset-0 z-[60] xl:hidden">
                    <button
                        className="absolute inset-0 bg-[#0A1420]/65 backdrop-blur-sm"
                        type="button"
                        onClick={closeMenu}
                        aria-label="Close navigation menu"
                    />
                    <aside
                        className="absolute right-0 top-0 flex h-full w-[min(88vw,24rem)] flex-col bg-[#101F30] px-7 py-7 text-[#F8F6F1] shadow-2xl"
                        id="mobile-navigation"
                        aria-label="Mobile navigation"
                    >
                        <div className="flex items-center justify-between gap-4">
                            <BrandLogo inverse />
                            <button
                                className="grid size-10 place-items-center rounded-full border border-white/15 text-white transition hover:border-[#C6A56B] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                type="button"
                                onClick={closeMenu}
                                aria-label="Close navigation menu"
                            >
                                <X aria-hidden="true" size={20} />
                            </button>
                        </div>

                        <nav
                            className="mt-12 flex flex-col"
                            aria-label="Mobile primary navigation"
                        >
                            {navigationItems.map((item) => (
                                <a
                                    className="border-b border-white/10 py-4 text-lg font-semibold text-[#F8F6F1] transition hover:pl-2 hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                    href={item.href}
                                    key={item.href}
                                    onClick={closeMenu}
                                >
                                    {item.label}
                                </a>
                            ))}
                        </nav>

                        <div className="mt-auto grid gap-3 pt-8">
                            <a
                                className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#C6A56B] px-6 py-3 text-sm font-bold text-[#101F30] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                href="#become-provider"
                                onClick={closeMenu}
                            >
                                Join as a professional
                            </a>
                            <Link
                                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/30 px-6 py-3 text-sm font-bold text-white transition hover:border-[#C6A56B] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                to="/login"
                                onClick={closeMenu}
                            >
                                Login / Register
                            </Link>
                            <Link
                                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-[#F8F6F1] transition hover:border-[#C6A56B] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                to="/admin/login"
                                onClick={closeMenu}
                            >
                                <Shield aria-hidden="true" size={16} className="text-[#C6A56B]" />
                                <span>Admin Console</span>
                            </Link>
                        </div>
                    </aside>
                </div>
            ) : null}
        </>
    );
}
