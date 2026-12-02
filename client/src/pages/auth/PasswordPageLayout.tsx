import type { ReactNode } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

export function PasswordPageLayout({
    title,
    description,
    eyebrow,
    heading,
    subheading,
    securityLabel = "Secure account access",
    children,
}: {
    /** Legacy: simple title above the form (used by ForgotPassword, ChangePassword pages) */
    title?: string;
    /** Legacy: simple description below the title */
    description?: string;
    /** New: small ALL-CAPS label above the heading (e.g. "Authentication Portal") */
    eyebrow?: string;
    /** New: large serif heading that replaces `title` when provided */
    heading?: string;
    /** New: subtitle below heading */
    subheading?: string;
    securityLabel?: string;
    children: ReactNode;
}) {
    const useNewStyle = Boolean(eyebrow || heading || subheading);

    return (
        <RegistrationLayout
            brandEyebrow="NEXORA Account"
            brandHeading="Trusted expertise."
            brandAccent="Local connections."
            brandDescription="Find local professionals or manage your services from your NEXORA account."
            securityLabel={securityLabel}
        >
            <div className="mx-auto w-full max-w-[30rem]">
                <div className="hidden lg:block">
                    <BrandLogo href="/" />
                </div>

                {useNewStyle ? (
                    <>
                        {eyebrow && (
                            <p className="mt-5 lg:mt-8 text-xs font-extrabold uppercase tracking-[0.2em] text-[#C6A56B] flex items-center gap-2">
                                <span className="block h-px w-6 bg-[#C6A56B]" />
                                {eyebrow}
                            </p>
                        )}
                        {heading && (
                            <h1 className="mt-3 font-['Cormorant_Garamond',Georgia,serif] text-4xl font-bold leading-tight tracking-[-0.02em] text-[#101F30] sm:text-5xl">
                                {heading}
                            </h1>
                        )}
                        {subheading && (
                            <p className="mt-2 text-sm leading-relaxed text-[#576561] sm:text-base">
                                {subheading}
                            </p>
                        )}
                        <div className="mt-6">{children}</div>
                    </>
                ) : (
                    <>
                        <h1 className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl leading-tight font-semibold sm:text-5xl lg:mt-8">
                            {title}
                        </h1>
                        <p className="mt-2 text-sm leading-relaxed text-[#576561] sm:text-base">
                            {description}
                        </p>
                        {children}
                    </>
                )}
            </div>
        </RegistrationLayout>
    );
}
