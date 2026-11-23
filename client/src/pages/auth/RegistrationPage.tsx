import { CircleAlert, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CustomerRegistration } from "../../features/registration/CustomerRegistration";
import { ProviderRegistration } from "../../features/registration/ProviderRegistration";
import {
    RoleSelector,
    type RegistrationRole,
} from "../../features/registration/registrationComponents";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

export function RegistrationPage({
    initialRole,
}: {
    initialRole?: RegistrationRole;
} = {}) {
    const location = useLocation();
    const effectiveRole: RegistrationRole =
        initialRole ||
        (location.pathname.includes("/provider") ? "provider" : "customer");
    const [role, setRole] = useState<RegistrationRole>(effectiveRole);
    const [statusMessage, setStatusMessage] = useState(
        effectiveRole === "customer"
            ? "Customer registration selected."
            : "Service provider registration selected."
    );

    useEffect(() => {
        if (initialRole) {
            setRole(initialRole);
        } else if (location.pathname.includes("/provider")) {
            setRole("provider");
        } else if (location.pathname.includes("/customer")) {
            setRole("customer");
        }
    }, [initialRole, location.pathname]);

    useEffect(() => {
        const previousTitle = document.title;
        document.title = "Register | NEXORA";

        const existingRobots = document.querySelector<HTMLMetaElement>(
            'meta[name="robots"]'
        );
        const previousRobotsContent = existingRobots?.content;
        const robots = existingRobots ?? document.createElement("meta");
        if (!existingRobots) {
            robots.name = "robots";
            document.head.appendChild(robots);
        }
        robots.content = "noindex, nofollow";

        return () => {
            document.title = previousTitle;
            if (existingRobots) {
                existingRobots.content = previousRobotsContent ?? "";
            } else {
                robots.remove();
            }
        };
    }, []);

    const announce = (message: string) => setStatusMessage(message);

    const showUnavailableNotice = (subject: string) => {
        announce(
            `${subject} is not available yet. NEXORA will enable it only after the required product, security and owner review is complete.`
        );
    };

    return (
        <RegistrationLayout>
            <header>
                <p className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-[0.2em] text-[#9E7F46] before:h-px before:w-7 before:bg-[#C6A56B]">
                    Join NEXORA
                </p>
                <h1 className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-[clamp(2.8rem,7vw,4.6rem)] font-semibold leading-[0.96] tracking-[-0.035em] text-[#101F30]">
                    Let&apos;s get you started.
                </h1>
                <p className="mt-4 max-w-xl text-base leading-7 text-[#697B76]">
                    Choose how you&apos;ll use NEXORA, then prepare your details
                    through a clear, secure onboarding experience.
                </p>
            </header>

            <div className="mt-7">
                <RoleSelector
                    value={role}
                    onChange={(nextRole) => {
                        setRole(nextRole);
                        announce(
                            nextRole === "customer"
                                ? "Customer registration selected. Your provider entries are preserved for this session."
                                : "Service provider registration selected. Your customer entries are preserved for this session."
                        );
                    }}
                />
            </div>

            <div
                className="mt-4 flex items-start gap-3 rounded-xl border border-[#D58C27]/20 bg-[#D58C27]/7 px-4 py-3 text-sm leading-6 text-[#66522E]"
                role="status"
                aria-live="polite"
            >
                <CircleAlert
                    className="mt-0.5 shrink-0 text-[#D58C27]"
                    aria-hidden="true"
                    size={18}
                />
                <span>{statusMessage}</span>
            </div>

            <div hidden={role !== "customer"}>
                <CustomerRegistration onStatus={announce} />
            </div>
            <div hidden={role !== "provider"}>
                <ProviderRegistration onStatus={announce} />
            </div>

            <footer className="mt-10 border-t border-[#101F30]/10 pt-6 text-center">
                <p className="text-sm text-[#697B76]">
                    Already have an account?{" "}
                    <Link
                        className="font-extrabold text-[#101F30] underline decoration-[#C6A56B] decoration-2 underline-offset-4 transition hover:text-[#9E7F46] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                        to="/login"
                    >
                        Sign in
                    </Link>
                </p>
                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-[#83918D]">
                    <LockKeyhole aria-hidden="true" size={14} />
                    Sensitive documents are never stored by this preview.
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs font-bold text-[#697B76]">
                    <button
                        className="transition hover:text-[#9E7F46] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                        type="button"
                        onClick={() => showUnavailableNotice("Privacy Policy")}
                    >
                        Privacy Policy
                    </button>
                    <button
                        className="transition hover:text-[#9E7F46] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                        type="button"
                        onClick={() =>
                            showUnavailableNotice("Terms and Conditions")
                        }
                    >
                        Terms and Conditions
                    </button>
                </div>
            </footer>
        </RegistrationLayout>
    );
}
