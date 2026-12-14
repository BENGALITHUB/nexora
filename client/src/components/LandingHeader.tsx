import { LayoutDashboard, LogOut, Menu, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { navigationItems } from "../features/landing/landingContent";
import { getCurrentUser, logout, type PublicUser } from "../features/auth/authApi";
import { BrandLogo } from "./BrandLogo";

interface LandingHeaderProps {
    currentUser?: PublicUser | null;
    onUserChange?: (user: PublicUser | null) => void;
}

export function LandingHeader({
    currentUser: controlledUser,
    onUserChange,
}: LandingHeaderProps = {}) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [internalUser, setInternalUser] = useState<PublicUser | null>(null);

    const activeUser = controlledUser !== undefined ? controlledUser : internalUser;

    useEffect(() => {
        if (controlledUser !== undefined) return;
        let mounted = true;
        getCurrentUser()
            .then(({ user }) => {
                if (mounted) setInternalUser(user);
            })
            .catch(() => {
                if (mounted) setInternalUser(null);
            });
        return () => {
            mounted = false;
        };
    }, [controlledUser]);

    const handleLogout = async () => {
        try {
            await logout();
        } catch {
            // Best-effort sign-out
        }
        if (onUserChange) {
            onUserChange(null);
        } else {
            setInternalUser(null);
        }
        setIsMenuOpen(false);
    };

    const dashboardPath =
        activeUser?.role === "admin"
            ? "/admin/overview"
            : activeUser?.role === "provider"
              ? "/provider/overview"
              : "/customer/overview";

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
                        className="hidden items-center gap-5 xl:gap-7 lg:flex"
                        aria-label="Primary navigation"
                    >
                        {navigationItems.map((item) => (
                            <a
                                className="relative py-2 text-sm font-semibold text-[#576561] transition after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-center after:scale-x-0 after:bg-[#C6A56B] after:transition-transform hover:text-[#101F30] hover:after:scale-x-100 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C6A56B]"
                                href={item.href}
                                key={item.href}
                            >
                                {item.label}
                            </a>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2.5 sm:gap-3">
                        {activeUser ? (
                            <div className="hidden md:flex items-center gap-2">
                                <Link
                                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#101F30]/18 bg-white/80 px-4 py-2 text-xs font-bold text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white"
                                    to={dashboardPath}
                                >
                                    <LayoutDashboard aria-hidden="true" size={14} className="text-[#C6A56B]" />
                                    <span>My Dashboard</span>
                                </Link>
                                {activeUser.role === "customer" && (
                                    <Link
                                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#101F30]/18 bg-white/80 px-4 py-2 text-xs font-bold text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white"
                                        to="/customer/bookings"
                                    >
                                        <span>My Bookings</span>
                                    </Link>
                                )}
                                <div className="inline-flex items-center gap-2 rounded-full bg-[#101F30] px-3.5 py-1.5 text-xs font-bold text-white">
                                    <span className="grid size-6 place-items-center rounded-full bg-[#C6A56B] text-[11px] font-extrabold text-[#101F30]">
                                        {(activeUser.fullName || "U").charAt(0).toUpperCase()}
                                    </span>
                                    <span className="max-w-[8rem] truncate">
                                        {activeUser.fullName}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        title="Sign out"
                                        aria-label="Sign out"
                                        className="ml-1 text-white/70 transition hover:text-[#C6A56B]"
                                    >
                                        <LogOut size={14} />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <Link
                                className="hidden min-h-10 items-center gap-2 rounded-full border border-[#101F30]/15 bg-transparent px-4 py-2 text-xs font-bold text-[#101F30] transition hover:border-[#101F30] hover:bg-[#101F30] hover:text-[#F8F6F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] md:inline-flex"
                                to="/login"
                            >
                                <UserRound aria-hidden="true" size={15} />
                                <span>Login</span>
                            </Link>
                        )}
                        <button
                            className="grid size-10 place-items-center rounded-full border border-[#101F30]/15 text-[#101F30] transition hover:border-[#C6A56B] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B] lg:hidden"
                            type="button"
                            onClick={() => setIsMenuOpen(true)}
                            aria-expanded={isMenuOpen}
                            aria-controls="mobile-navigation"
                            aria-label="Open navigation menu"
                        >
                            <Menu aria-hidden="true" size={20} />
                        </button>
                    </div>
                </div>
            </header>

            {isMenuOpen ? (
                <div className="fixed inset-0 z-[60] lg:hidden">
                    <button
                        className="absolute inset-0 bg-[#0A1420]/65 backdrop-blur-sm"
                        type="button"
                        onClick={closeMenu}
                        aria-label="Close navigation menu"
                    />
                    <aside
                        className="absolute right-0 top-0 flex h-full w-[min(88vw,24rem)] flex-col bg-[#101F30] px-6 py-6 text-[#F8F6F1] shadow-2xl overflow-y-auto"
                        id="mobile-navigation"
                        aria-label="Mobile navigation"
                    >
                        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-5">
                            <BrandLogo inverse />
                            <button
                                className="grid size-9 place-items-center rounded-full border border-white/15 text-white transition hover:border-[#C6A56B] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                type="button"
                                onClick={closeMenu}
                                aria-label="Close navigation menu"
                            >
                                <X aria-hidden="true" size={18} />
                            </button>
                        </div>

                        <div className="mt-6">
                            <span className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-[#C6A56B]/80 block mb-2">
                                Navigation
                            </span>
                            <nav
                                className="flex flex-col"
                                aria-label="Mobile primary navigation"
                            >
                                {navigationItems.map((item) => (
                                    <a
                                        className="flex items-center justify-between border-b border-white/5 py-3 text-base font-semibold text-[#F8F6F1] transition hover:pl-2 hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                        href={item.href}
                                        key={item.href}
                                        onClick={closeMenu}
                                    >
                                        <span>{item.label}</span>
                                        <span className="text-[#C6A56B]/40 text-xs">→</span>
                                    </a>
                                ))}
                            </nav>
                        </div>

                        <div className="mt-auto grid gap-3 pt-6 border-t border-white/10">
                            {activeUser ? (
                                <>
                                    <div className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3">
                                        <span className="grid size-9 place-items-center rounded-full bg-[#C6A56B] text-sm font-extrabold text-[#101F30]">
                                            {(activeUser.fullName || "U").charAt(0).toUpperCase()}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-bold text-white">
                                                {activeUser.fullName}
                                            </p>
                                            <p className="text-[11px] uppercase tracking-wider text-[#C6A56B]">
                                                {activeUser.role}
                                            </p>
                                        </div>
                                    </div>
                                    <Link
                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#C6A56B] px-5 py-2.5 text-sm font-extrabold text-[#101F30]"
                                        to={dashboardPath}
                                        onClick={closeMenu}
                                    >
                                        <LayoutDashboard size={16} />
                                        <span>My Dashboard</span>
                                    </Link>
                                    {activeUser.role === "customer" && (
                                        <Link
                                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-bold text-white"
                                            to="/customer/bookings"
                                            onClick={closeMenu}
                                        >
                                            <span>My Bookings</span>
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-bold text-white/80 hover:text-white"
                                    >
                                        <LogOut size={16} />
                                        <span>Logout</span>
                                    </button>
                                </>
                            ) : (
                                <Link
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-bold text-white transition hover:border-[#C6A56B] hover:text-[#C6A56B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                                    to="/login"
                                    onClick={closeMenu}
                                >
                                    <UserRound size={16} />
                                    <span>Login</span>
                                </Link>
                            )}
                        </div>
                    </aside>
                </div>
            ) : null}
        </>
    );
}
