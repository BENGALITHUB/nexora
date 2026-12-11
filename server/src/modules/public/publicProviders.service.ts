import { Types } from "mongoose";
import { UserModel, resolveProviderDisplayName } from "../users/user.model.js";
import { ServiceCategoryModel } from "../categories/category.model.js";
import { CustomerReviewModel } from "../reviews/review.model.js";
import { BookingModel } from "../providers/provider.model.js";
import { haversineDistanceKm, isValidLatLng } from "../locations/location.service.js";

export interface NearbyProvidersQuery {
    lat: number;
    lng: number;
    radiusKm: number;
    service?: string;
    availableNow?: boolean;
    minRating?: number;
    limit?: number;
}

export interface PublicNearbyProviderDto {
    id: string;
    organizationName: string;
    primaryCategory: string;
    categories: string[];
    verifiedSkills: string[];
    rating: number;
    reviewCount: number;
    completedBookingsCount: number;
    serviceRadiusKm: number;
    distanceKm: number;
    city: string;
    publicAreaLabel: string;
    isAvailable: boolean;
    kycVerified: boolean;
    coordinates: {
        lat: number;
        lng: number;
    };
    startingPrice: number | null;
}

export interface NearbyProvidersResponse {
    searchCenter: {
        lat: number;
        lng: number;
        radiusKm: number;
    };
    total: number;
    providers: PublicNearbyProviderDto[];
}

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function roundPublicCoordinate(value: number): number {
    return Math.round(value * 1000) / 1000;
}

function extractVerifiedSkills(pp: Record<string, any>): string[] {
    if (Array.isArray(pp.skillCapabilities) && pp.skillCapabilities.length > 0) {
        const verified = pp.skillCapabilities
            .filter((s: any) => s && s.skillName && s.status === "VERIFIED")
            .map((s: any) => String(s.skillName).trim());
        if (verified.length > 0) {
            return Array.from(new Set(verified));
        }
    }
    if (Array.isArray(pp.skills)) {
        return Array.from(
            new Set(
                pp.skills
                    .map((s: unknown) => String(s || "").trim())
                    .filter(Boolean)
            )
        );
    }
    return [];
}

function extractCategories(pp: Record<string, any>): string[] {
    const raw = [
        pp.mainCategory ? String(pp.mainCategory).trim() : "",
        ...(Array.isArray(pp.additionalCategories)
            ? pp.additionalCategories.map((c: unknown) => String(c || "").trim())
            : []),
    ].filter(Boolean);
    return Array.from(new Set(raw));
}

function matchesServiceFilter(
    provider: any,
    serviceQuery: string,
    matchedCategoryIds: Set<string>,
    matchedCategoryNames: Set<string>
): boolean {
    const q = serviceQuery.trim().toLowerCase();
    if (!q || q === "all") return true;

    const pp = (provider.providerProfile || {}) as Record<string, any>;
    const normalizedQ = q.replace(/[-_]+/g, " ");

    const cats = extractCategories(pp).map((c) => c.toLowerCase());
    if (
        cats.some(
            (c) =>
                c === q ||
                c === normalizedQ ||
                c.includes(normalizedQ) ||
                normalizedQ.includes(c) ||
                matchedCategoryNames.has(c)
        )
    ) {
        return true;
    }

    if (Array.isArray(pp.serviceCategoryIds) && matchedCategoryIds.size > 0) {
        if (pp.serviceCategoryIds.some((id: unknown) => matchedCategoryIds.has(String(id)))) {
            return true;
        }
    }

    const verifiedSkills = extractVerifiedSkills(pp).map((s) => s.toLowerCase());
    if (verifiedSkills.some((s) => s.includes(normalizedQ) || normalizedQ.includes(s))) {
        return true;
    }

    if (Array.isArray(pp.skillCapabilities)) {
        const capMatch = pp.skillCapabilities.some((cap: any) => {
            if (!cap || cap.status === "PENDING_VERIFICATION") return false;
            const catName = String(cap.categoryName || "").toLowerCase();
            const skillName = String(cap.skillName || "").toLowerCase();
            return (
                catName === q ||
                catName === normalizedQ ||
                catName.includes(normalizedQ) ||
                skillName.includes(normalizedQ)
            );
        });
        if (capMatch) return true;
    }

    return false;
}

function resolveProviderCoordinates(provider: any): { lat: number; lng: number } | null {
    const pp = (provider.providerProfile || {}) as Record<string, any>;
    const rawCoords = pp.coordinates?.coordinates ?? pp.workingLocation?.coordinates;
    if (Array.isArray(rawCoords) && rawCoords.length >= 2) {
        const [lng, lat] = rawCoords;
        if (isValidLatLng(lat, lng)) {
            return { lat, lng };
        }
    }
    if (provider.location) {
        const { latitude, longitude } = provider.location;
        if (isValidLatLng(latitude, longitude)) {
            return { lat: latitude, lng: longitude };
        }
    }
    return null;
}

export async function findNearbyPublicProviders(
    query: NearbyProvidersQuery
): Promise<NearbyProvidersResponse> {
    const { lat, lng, radiusKm, service, availableNow, minRating } = query;
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 30));

    const matchedCategoryIds = new Set<string>();
    const matchedCategoryNames = new Set<string>();

    if (service && service.trim() && service.trim().toLowerCase() !== "all") {
        const safeTerm = new RegExp(escapeRegex(service.trim().replace(/[-_]+/g, " ")), "i");
        try {
            if (typeof ServiceCategoryModel.find === "function") {
                const cats = await ServiceCategoryModel.find({
                    active: { $ne: false },
                    $or: [
                        { name: safeTerm },
                        { slug: safeTerm },
                        { "subcategoryDetails.name": safeTerm },
                        { "subcategoryDetails.services.name": safeTerm },
                    ],
                })
                    .select("_id name")
                    .lean();
                for (const cat of cats as any[]) {
                    if (cat._id) matchedCategoryIds.add(String(cat._id));
                    if (cat.name) matchedCategoryNames.add(String(cat.name).toLowerCase());
                }
            }
        } catch {
            // Non-fatal: continue with direct category/skill string matching
        }
    }

    const baseMatch: Record<string, unknown> = {
        role: "provider",
        status: "active",
        accountStatus: { $in: ["active", null] },
        approvalStatus: { $in: ["approved", null] },
        "providerProfile.kycStatus": "verified",
        "providerProfile.travelRadiusKm": { $gt: 0 },
    };

    if (availableNow) {
        baseMatch["providerProfile.isAvailable"] = { $ne: false };
        baseMatch["providerProfile.availability"] = { $ne: "unavailable" };
    }

    const publicProjection = {
        _id: 1,
        fullName: 1,
        role: 1,
        "location.city": 1,
        "location.district": 1,
        "location.state": 1,
        "location.latitude": 1,
        "location.longitude": 1,
        "providerProfile.organizationName": 1,
        "providerProfile.mainCategory": 1,
        "providerProfile.additionalCategories": 1,
        "providerProfile.serviceCategoryIds": 1,
        "providerProfile.skills": 1,
        "providerProfile.skillCapabilities": 1,
        "providerProfile.serviceArea": 1,
        "providerProfile.travelRadiusKm": 1,
        "providerProfile.coordinates": 1,
        "providerProfile.workingLocation": 1,
        "providerProfile.isAvailable": 1,
        "providerProfile.availability": 1,
        "providerProfile.expectedCharges": 1,
        "providerProfile.averageRating": 1,
        "providerProfile.kycStatus": 1,
    };

    let rawProviders: any[] = [];
    let usedGeoNear = false;

    if (typeof UserModel.aggregate === "function") {
        try {
            const aggResults = await UserModel.aggregate([
                {
                    $geoNear: {
                        near: { type: "Point", coordinates: [lng, lat] },
                        distanceField: "geoDistanceMeters",
                        maxDistance: radiusKm * 1000,
                        spherical: true,
                        query: baseMatch,
                        key: "providerProfile.coordinates",
                    },
                },
                { $project: { ...publicProjection, geoDistanceMeters: 1 } },
                { $limit: 200 },
            ]);
            if (Array.isArray(aggResults)) {
                rawProviders = aggResults;
                usedGeoNear = true;
            }
        } catch {
            usedGeoNear = false;
        }
    }

    if (!usedGeoNear) {
        rawProviders = await UserModel.find(baseMatch)
            .select(publicProjection)
            .limit(200)
            .lean();
    }

    const eligibleWithDistance: Array<{ doc: any; coords: { lat: number; lng: number }; distanceKm: number; travelRadiusKm: number }> = [];

    for (const doc of rawProviders) {
        const pp = (doc.providerProfile || {}) as Record<string, any>;
        const travelRadiusKm = Number(pp.travelRadiusKm);
        if (!Number.isFinite(travelRadiusKm) || travelRadiusKm <= 0) continue;

        const coords = resolveProviderCoordinates(doc);
        if (!coords) continue;

        const distanceKm =
            typeof doc.geoDistanceMeters === "number" && Number.isFinite(doc.geoDistanceMeters)
                ? Math.round((doc.geoDistanceMeters / 1000) * 10) / 10
                : haversineDistanceKm(lat, lng, coords.lat, coords.lng);

        // Enforce dual serviceability: within customer's search radius AND within provider's own coverage radius
        if (distanceKm > radiusKm || distanceKm > travelRadiusKm) continue;

        if (service && !matchesServiceFilter(doc, service, matchedCategoryIds, matchedCategoryNames)) {
            continue;
        }

        eligibleWithDistance.push({ doc, coords, distanceKm, travelRadiusKm });
    }

    if (eligibleWithDistance.length === 0) {
        return {
            searchCenter: { lat, lng, radiusKm },
            total: 0,
            providers: [],
        };
    }

    const providerObjectIds = eligibleWithDistance
        .map((item) => item.doc._id)
        .filter((id) => Types.ObjectId.isValid(String(id)))
        .map((id) => new Types.ObjectId(String(id)));

    const reviewMap = new Map<string, { avgRating: number; reviewCount: number }>();
    const completedMap = new Map<string, number>();

    if (providerObjectIds.length > 0) {
        const [reviewStats, bookingStats] = await Promise.all([
            typeof CustomerReviewModel.aggregate === "function"
                ? CustomerReviewModel.aggregate([
                      {
                          $match: {
                              providerId: { $in: providerObjectIds },
                              moderationStatus: {
                                  $in: ["PUBLISHED", "HIDDEN", "FLAGGED", "REVISION_REQUIRED", null],
                              },
                              $or: [
                                  { revieweeRole: "provider" },
                                  { reviewerRole: { $exists: false } },
                              ],
                          },
                      },
                      {
                          $group: {
                              _id: "$providerId",
                              avgRating: { $avg: "$rating" },
                              reviewCount: { $sum: 1 },
                          },
                      },
                  ]).catch(() => [])
                : Promise.resolve([]),
            typeof BookingModel.aggregate === "function"
                ? BookingModel.aggregate([
                      {
                          $match: {
                              providerId: { $in: providerObjectIds },
                              status: {
                                  $in: [
                                      "SERVICE_COMPLETED",
                                      "CUSTOMER_CONFIRMED",
                                      "PAYMENT_COMPLETED",
                                      "RATING_COMPLETED",
                                  ],
                              },
                          },
                      },
                      {
                          $group: {
                              _id: "$providerId",
                              completedCount: { $sum: 1 },
                          },
                      },
                  ]).catch(() => [])
                : Promise.resolve([]),
        ]);

        for (const r of reviewStats as any[]) {
            reviewMap.set(String(r._id), {
                avgRating: Math.round(Number(r.avgRating || 0) * 10) / 10,
                reviewCount: Number(r.reviewCount || 0),
            });
        }
        for (const b of bookingStats as any[]) {
            completedMap.set(String(b._id), Number(b.completedCount || 0));
        }
    }

    let dtos: PublicNearbyProviderDto[] = eligibleWithDistance.map(
        ({ doc, coords, distanceKm, travelRadiusKm }) => {
            const id = String(doc._id);
            const pp = (doc.providerProfile || {}) as Record<string, any>;
            const rev = reviewMap.get(id);
            const rating = rev
                ? rev.avgRating
                : Math.round(Number(pp.averageRating || 0) * 10) / 10;
            const reviewCount = rev ? rev.reviewCount : 0;
            const completedBookingsCount = completedMap.get(id) || 0;
            const categories = extractCategories(pp);
            const city = String(doc.location?.city || doc.location?.district || "").trim();
            const publicAreaLabel =
                String(pp.serviceArea || "").trim() ||
                [city, doc.location?.state].filter(Boolean).join(", ") ||
                "Verified Service Area";

            return {
                id,
                organizationName: resolveProviderDisplayName(doc),
                primaryCategory: categories[0] || String(pp.mainCategory || "Service Provider"),
                categories,
                verifiedSkills: extractVerifiedSkills(pp),
                rating,
                reviewCount,
                completedBookingsCount,
                serviceRadiusKm: travelRadiusKm,
                distanceKm,
                city,
                publicAreaLabel,
                isAvailable:
                    pp.isAvailable !== false && pp.availability !== "unavailable",
                kycVerified: true,
                coordinates: {
                    lat: roundPublicCoordinate(coords.lat),
                    lng: roundPublicCoordinate(coords.lng),
                },
                startingPrice:
                    typeof pp.expectedCharges === "number" && pp.expectedCharges > 0
                        ? pp.expectedCharges
                        : null,
            };
        }
    );

    if (typeof minRating === "number" && Number.isFinite(minRating) && minRating > 0) {
        dtos = dtos.filter((p) => p.rating >= minRating);
    }

    dtos.sort((a, b) => {
        if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.completedBookingsCount - a.completedBookingsCount;
    });

    const limited = dtos.slice(0, limit);

    return {
        searchCenter: { lat, lng, radiusKm },
        total: dtos.length,
        providers: limited,
    };
}
