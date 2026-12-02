export function normalizeEmail(value: string): string {
    return value.trim().toLowerCase().normalize("NFKC");
}

export function normalizeIndianMobile(value: string): string {
    const digits = value.replace(/\D/g, "");
    const national =
        digits.length === 12 && digits.startsWith("91")
            ? digits.slice(2)
            : digits;
    return `+91${national}`;
}
