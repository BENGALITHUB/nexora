import type { ReactNode } from "react";
import { BrandLogo } from "../../components/BrandLogo";
import { RegistrationLayout } from "../../layouts/RegistrationLayout";

export function PasswordPageLayout({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <RegistrationLayout
            brandEyebrow="NEXORA Account"
            brandHeading="Trusted expertise."
            brandAccent="Local connections."
            brandDescription="Find local professionals or manage your services from your NEXORA account."
            securityLabel="Secure account access"
        >
            <div className="mx-auto w-full max-w-[30rem]">
                <div className="hidden lg:block">
                    <BrandLogo href="/" />
                </div>
                <h1 className="mt-4 font-['Cormorant_Garamond',Georgia,serif] text-4xl leading-tight font-semibold sm:text-5xl lg:mt-8">
                    {title}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#576561] sm:text-base">
                    {description}
                </p>
                {children}
            </div>
        </RegistrationLayout>
    );
}
