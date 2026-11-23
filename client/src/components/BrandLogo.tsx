type BrandLogoProps = {
    inverse?: boolean;
    href?: string;
};

export function BrandLogo({ inverse = false, href = "#hero" }: BrandLogoProps) {
    return (
        <a
            className="inline-flex items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C6A56B]"
            href={href}
            aria-label="NEXORA home"
        >
            <span className="grid size-11 place-items-center rounded-full border border-[#C6A56B] bg-[#C6A56B] font-['Cormorant_Garamond',Georgia,serif] text-2xl font-bold text-[#101F30] shadow-[0_10px_30px_rgba(198,165,107,0.28)]">
                N
            </span>
            <span className="flex flex-col leading-none">
                <span
                    className={`font-['Cormorant_Garamond',Georgia,serif] text-[1.45rem] font-bold tracking-[0.17em] ${inverse ? "text-[#F8F6F1]" : "text-[#101F30]"}`}
                >
                    NEXORA
                </span>
                <span
                    className={`mt-1 text-[0.65rem] font-bold uppercase tracking-[0.16em] ${inverse ? "text-[#B3C1BD]" : "text-[#697B76]"}`}
                >
                    Services &amp; Manpower
                </span>
            </span>
        </a>
    );
}
