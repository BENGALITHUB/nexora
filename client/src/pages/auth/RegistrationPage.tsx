import { CircleAlert, LockKeyhole } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
    getRegistrationLegalPolicies,
    type RegistrationLegalPolicies,
} from "../../features/auth/authApi";
import { CustomerRegistration } from "../../features/registration/CustomerRegistration";
import { ProviderRegistration } from "../../features/registration/ProviderRegistration";
import {
    DEFAULT_REGISTRATION_POLICIES,
    PolicyFullModal,
    type PolicyKind,
} from "../../features/registration/RegistrationPolicies";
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
    const [legalPolicies, setLegalPolicies] = useState<RegistrationLegalPolicies>(
        DEFAULT_REGISTRATION_POLICIES
    );
    const [activePolicyModal, setActivePolicyModal] = useState<{
        role: RegistrationRole;
        type: PolicyKind;
    } | null>(null);

    useEffect(() => {
        let cancelled = false;
        const loadPolicies = () => {
            getRegistrationLegalPolicies()
                .then((data) => {
                    if (!cancelled && data?.customer && data?.provider) {
                        setLegalPolicies(data);
                    }
                })
                .catch(() => {
                    // Keep default policy points if backend is unreachable
                });
        };

        loadPolicies();
        window.addEventListener("focus", loadPolicies);
        return () => {
            cancelled = true;
            window.removeEventListener("focus", loadPolicies);
        };
    }, []);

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

    const activeModalPolicies = activePolicyModal
        ? legalPolicies[activePolicyModal.role]
        : null;

    return (
        <RegistrationLayout>
            <header className="mt-2 lg:mt-6">
                <p className="flex items-center gap-2.5 text-[0.6875rem] font-bold uppercase tracking-[0.22em] text-[#9E7F46] before:h-px before:w-6 before:bg-[#C6A56B]">
                    New Account Registration
                </p>
                <h1 className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-3xl sm:text-4xl lg:text-[2.65rem] font-semibold leading-[1.1] tracking-[-0.025em] text-[#101F30]">
                    Let&apos;s get you started.
                </h1>
                <p className="mt-2 max-w-xl text-sm sm:text-base leading-relaxed text-[#576561]">
                    Choose your account tier, then complete your verified profile through our guided onboarding experience.
                </p>
            </header>

            <div className="mt-6">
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
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#C6A56B]/25 bg-white/70 p-3 sm:p-3.5 text-xs sm:text-sm leading-relaxed text-[#66522E] shadow-2xs backdrop-blur-xs"
                role="status"
                aria-live="polite"
            >
                <CircleAlert
                    className="mt-0.5 shrink-0 text-[#9E7F46]"
                    aria-hidden="true"
                    size={17}
                />
                <span>{statusMessage}</span>
            </div>

            <div hidden={role !== "customer"}>
                <CustomerRegistration
                    onStatus={announce}
                    policies={legalPolicies.customer}
                    onViewPolicy={(type) =>
                        setActivePolicyModal({ role: "customer", type })
                    }
                />
            </div>
            <div hidden={role !== "provider"}>
                <ProviderRegistration
                    onStatus={announce}
                    policies={legalPolicies.provider}
                    onViewPolicy={(type) =>
                        setActivePolicyModal({ role: "provider", type })
                    }
                />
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
                        onClick={() =>
                            setActivePolicyModal({ role, type: "privacy" })
                        }
                    >
                        Privacy Policy
                    </button>
                    <button
                        className="transition hover:text-[#9E7F46] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6A56B]"
                        type="button"
                        onClick={() =>
                            setActivePolicyModal({ role, type: "terms" })
                        }
                    >
                        Terms and Conditions
                    </button>
                </div>
            </footer>

            <PolicyFullModal
                isOpen={Boolean(activePolicyModal)}
                roleLabel={
                    activePolicyModal?.role === "provider"
                        ? "Service Provider"
                        : "Customer"
                }
                policyType={activePolicyModal?.type ?? "terms"}
                points={
                    activePolicyModal && activeModalPolicies
                        ? activePolicyModal.type === "terms"
                            ? activeModalPolicies.termsAndConditions
                            : activeModalPolicies.privacyPolicy
                        : []
                }
                updatedAt={activeModalPolicies?.updatedAt}
                onClose={() => setActivePolicyModal(null)}
            />
        </RegistrationLayout>
    );
}
