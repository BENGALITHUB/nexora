import { env } from "../../config/environment";

export interface PublicServiceItem {
    id: string;
    name: string;
    slug: string;
    description: string;
    basePrice: number;
    estimatedDuration: string;
    active: boolean;
    keywords: string[];
}

export interface PublicSubcategoryItem {
    id: string;
    name: string;
    slug: string;
    description: string;
    active: boolean;
    services: PublicServiceItem[];
}

export interface PublicCategoryItem {
    id: string;
    name: string;
    slug: string;
    icon: string;
    description: string;
    startingPrice: number;
    active: boolean;
    subcategories: string[];
    subcategoryDetails?: PublicSubcategoryItem[];
}

export async function fetchPublicCatalogue(query?: string): Promise<PublicCategoryItem[]> {
    const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
    const response = await fetch(`${env.VITE_API_BASE_URL}/categories${qs}`, {
        method: "GET",
        headers: {
            Accept: "application/json",
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to fetch service catalogue (${response.status})`);
    }

    const payload = (await response.json()) as {
        success?: boolean;
        data?: PublicCategoryItem[];
        message?: string;
    };

    if (!payload.success || !Array.isArray(payload.data)) {
        throw new Error(payload.message || "Invalid service catalogue response.");
    }

    return payload.data;
}
