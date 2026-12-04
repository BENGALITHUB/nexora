import mongoose, { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { resolveAssetUrl } from "../../utils/cloudinary.js";
import { recordAuditLog } from "./adminAuditLog.model.js";
import { getPlatformPreferences } from "./platformPreferences.model.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
} from "../providers/provider.model.js";
import { CustomerNotificationModel } from "../customers/customer.model.js";
import { UserModel } from "../users/user.model.js";
import { categoryService } from "../categories/category.service.js";
import { isProviderAvailableForSlot } from "../providers/provider.service.js";
import { OngoingEngagementModel } from "../ongoingEnquiries/ongoingEngagement.model.js";
import { acquireProviderScheduleLock } from "../ongoingEnquiries/providerScheduleGuard.model.js";
import {
    canQueryModel,
    checkOneTimeSlotConflicts,
    getEngagementOccurrenceForDate,
    intervalsOverlap,
    parseTimeToMinutes,
    resolveOneTimeServiceDurationMinutes,
} from "../ongoingEnquiries/recurringSchedule.service.js";
import { sendManpowerEventEmail } from "../../services/email/email.service.js";

function escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

const RADIUS_BANDS = [
    { round: 1, minKm: 0, maxKm: 5 },
    { round: 2, minKm: 0, maxKm: 10 },
    { round: 3, minKm: 0, maxKm: 20 },
] as const;

export function deriveDispatchStatus(offer: any): string {
    if (offer.dispatchStatus) return offer.dispatchStatus;
    if (offer.status === "ACCEPTED") return "PROVIDER_ACCEPTED";
    if (offer.status === "REJECTED") return "REJECTED";
    if (offer.status === "CANCELLED") return "CANCELLED";
    if (offer.status === "EXPIRED") return "EXPIRED";
    if (offer.status === "NO_MATCH") return "NO_MATCH";
    if (offer.status === "MATCHING") return "MATCHING";
    if (offer.reviewStatus === "APPROVED") {
        return offer.dispatchOffers?.length > 0 || offer.providerId
            ? "OFFER_SENT"
            : "APPROVED";
    }
    return "PENDING_REVIEW";
}

function isActuallyAssigned(offer: any, linkedBooking?: any): boolean {
    const ds = deriveDispatchStatus(offer);
    if (
        ["PROVIDER_ACCEPTED", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "CUSTOMER_CONFIRMED"].includes(ds)
    ) {
        return true;
    }
    if (
        linkedBooking &&
        ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED", "SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"].includes(
            linkedBooking.status
        )
    ) {
        return true;
    }
    return false;
}

async function notifyCustomer(params: {
    customerId?: Types.ObjectId | string;
    offerId: string;
    title: string;
    message: string;
    eventKey: string;
}) {
    if (!params.customerId) return;
    const customer = await UserModel.findById(params.customerId)
        .select("_id email fullName")
        .lean();
    if (!customer) return;

    await CustomerNotificationModel.create({
        customerId: customer._id,
        type: "MATCH",
        title: params.title,
        message: params.message,
        link: "/customer/requests",
    }).catch(() => {});

    if (customer.email) {
        await sendManpowerEventEmail({
            recipient: customer.email,
            recipientId: customer._id as Types.ObjectId,
            recipientName: customer.fullName || "NEXORA Customer",
            subject: params.title,
            text: params.message,
            idempotencyKey: `sr:${params.offerId}:${params.eventKey}:${customer._id}`,
            metadata: { offerId: params.offerId },
        });
    }
}

export class AdminServiceRequestService {
    async listRequests(query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        urgency?: string;
    }) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
        const filter: Record<string, unknown> = {};

        if (query.status && query.status !== "ALL") {
            filter.$or = [
                { dispatchStatus: query.status },
                { reviewStatus: query.status },
                { status: query.status },
            ];
        }
        if (query.urgency && query.urgency !== "ALL") {
            filter.urgency = query.urgency;
        }
        if (query.search?.trim()) {
            const regex = new RegExp(escapeRegex(query.search.trim()), "i");
            const searchOr = [
                { offerId: regex },
                { customerName: regex },
                { serviceName: regex },
                { category: regex },
                { address: regex },
                { city: regex },
            ];
            if (filter.$or) {
                filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
                delete filter.$or;
            } else {
                filter.$or = searchOr;
            }
        }

        const [items, totalCount, allOffers] = await Promise.all([
            ServiceOfferModel.find(filter)
                .populate("providerId", "fullName mobile providerProfile.mainCategory")
                .populate("customerId", "fullName email mobile")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            ServiceOfferModel.countDocuments(filter),
            ServiceOfferModel.find()
                .select("status reviewStatus dispatchStatus urgency")
                .lean(),
        ]);

        const bookingIds = items.map((o: any) => o.bookingId).filter(Boolean);
        const bookings =
            bookingIds.length > 0
                ? await BookingModel.find({ bookingId: { $in: bookingIds } })
                      .select("bookingId status providerId amount")
                      .lean()
                : [];
        const bookingById = new Map(bookings.map((b: any) => [b.bookingId, b]));

        let pendingReview = 0;
        let activeMatching = 0;
        let providerAccepted = 0;
        let assignedRequests = 0;
        let noMatch = 0;
        let cancelledOrExpired = 0;
        let emergencyCount = 0;

        for (const o of allOffers) {
            const ds = deriveDispatchStatus(o);
            if (ds === "PENDING_REVIEW") pendingReview += 1;
            if (["MATCHING", "OFFER_SENT", "APPROVED"].includes(ds)) activeMatching += 1;
            if (ds === "PROVIDER_ACCEPTED") providerAccepted += 1;
            if (["ASSIGNED", "IN_PROGRESS", "COMPLETED", "CUSTOMER_CONFIRMED"].includes(ds)) {
                assignedRequests += 1;
            }
            if (ds === "NO_MATCH") noMatch += 1;
            if (["CANCELLED", "EXPIRED", "REJECTED"].includes(ds)) cancelledOrExpired += 1;
            if (
                ["EMERGENCY", "IMMEDIATE", "HIGH"].includes(String(o.urgency)) &&
                !["CANCELLED", "EXPIRED", "REJECTED", "COMPLETED", "CUSTOMER_CONFIRMED"].includes(ds)
            ) {
                emergencyCount += 1;
            }
        }

        const nonCancelled = allOffers.length - cancelledOrExpired;
        const autoMatchRatio =
            nonCancelled > 0
                ? Math.round(((providerAccepted + assignedRequests) / nonCancelled) * 100)
                : 0;

        return {
            items: items.map((o: any) => {
                const linkedBooking = o.bookingId ? bookingById.get(o.bookingId) : undefined;
                const ds = deriveDispatchStatus(o);
                const assigned = isActuallyAssigned(o, linkedBooking);
                const assignedProviderName =
                    assigned && (o.providerId?.fullName || o.matchingMeta?.providerAssignedName)
                        ? o.providerId?.fullName || o.matchingMeta?.providerAssignedName
                        : "Unassigned";

                return {
                    id: o.offerId,
                    offerId: o.offerId,
                    customerId: o.customerId?._id
                        ? String(o.customerId._id)
                        : o.customerId
                          ? String(o.customerId)
                          : undefined,
                    customer: o.customerName || o.customerId?.fullName || "Customer",
                    customerPhone: o.customerPhone || o.customerId?.mobile || "",
                    customerEmail: o.customerId?.email || "",
                    category: o.category,
                    subcategory: o.subcategory || "",
                    service: o.serviceName,
                    description: o.description,
                    urgency: o.urgency || "TODAY",
                    location: [o.address, o.city, o.pinCode].filter(Boolean).join(", "),
                    date: `${o.requestedDate} ${o.preferredTime || ""}`.trim(),
                    budget: o.budget ? `₹${o.budget}` : "Not specified",
                    reviewStatus: o.reviewStatus || (ds === "REJECTED" ? "REJECTED" : "PENDING_REVIEW"),
                    matchingStatus: ds,
                    assignedProvider: assignedProviderName,
                    bookingId: o.bookingId || "",
                    bookingStatus: linkedBooking?.status || "",
                    radiusTierKm: o.matchingMeta?.radiusTierKm ?? 10,
                    noMatchReason: o.matchingMeta?.noMatchReason || "",
                    rejectionReason: o.rejectionReason || "",
                    clarificationNote: o.clarificationNote || "",
                    offersCount: Array.isArray(o.dispatchOffers) ? o.dispatchOffers.length : 0,
                    createdAt: o.createdAt,
                };
            }),
            pagination: {
                page,
                limit,
                totalCount,
                totalPages: Math.ceil(totalCount / limit) || 1,
            },
            stats: {
                totalRequests: allOffers.length,
                pendingReview,
                activeMatching,
                providerAccepted,
                assignedRequests,
                noMatch,
                cancelledOrExpired,
                emergencyCount,
                autoMatchRatio,
            },
        };
    }

    async getRequestDetails(offerId: string) {
        const offer: any = await ServiceOfferModel.findOne({ offerId })
            .populate("providerId", "fullName mobile email providerProfile.mainCategory")
            .populate("customerId", "fullName email mobile location")
            .lean();

        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }

        const linkedBooking =
            (offer.bookingId
                ? await BookingModel.findOne({ bookingId: offer.bookingId }).lean()
                : null) ||
            (await BookingModel.findOne({ offerId: offer.offerId }).lean());

        const eligible = await this.findEligibleProviders(offerId);

        const attachments = Array.isArray(offer.mediaAttachments)
            ? offer.mediaAttachments.map((m: any) => ({
                  ...m,
                  secureUrl: resolveAssetUrl(m) || m.secureUrl,
              }))
            : [];

        return {
            request: {
                ...offer,
                id: offer.offerId,
                dispatchStatus: deriveDispatchStatus(offer),
                reviewStatus: offer.reviewStatus || "PENDING_REVIEW",
                mediaAttachments: attachments,
                isAssigned: isActuallyAssigned(offer, linkedBooking),
            },
            booking: linkedBooking,
            eligibleProviders: eligible,
        };
    }

    async reviewRequest(
        offerId: string,
        admin: { id: string; fullName: string; email: string },
        decision: "APPROVED" | "REJECTED" | "NEEDS_CLARIFICATION",
        reasonOrRemarks?: string,
        ip = "127.0.0.1"
    ) {
        const offer: any = await ServiceOfferModel.findOne({ offerId });
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }

        const currentReview = offer.reviewStatus || "PENDING_REVIEW";
        const currentDispatch = deriveDispatchStatus(offer);

        if (currentDispatch === "CANCELLED" || currentDispatch === "REJECTED") {
            throw new ApiError(
                409,
                "INVALID_STATUS_TRANSITION",
                `Cannot review request in ${currentDispatch} state.`
            );
        }
        if (decision === "APPROVED" && currentReview === "APPROVED") {
            throw new ApiError(409, "ALREADY_APPROVED", "Service request is already approved.");
        }
        if (decision === "REJECTED" && (!reasonOrRemarks || reasonOrRemarks.trim().length < 5)) {
            throw new ApiError(400, "REASON_REQUIRED", "A rejection reason (min 5 characters) is required.");
        }
        if (
            decision === "NEEDS_CLARIFICATION" &&
            (!reasonOrRemarks || reasonOrRemarks.trim().length < 5)
        ) {
            throw new ApiError(400, "REASON_REQUIRED", "Clarification note (min 5 characters) is required.");
        }

        if (decision === "APPROVED") {
            if (!offer.category || !offer.address || !offer.requestedDate) {
                throw new ApiError(
                    400,
                    "INCOMPLETE_REQUEST",
                    "Category, location, and requested date are required before approval."
                );
            }
        }

        const prevState = currentDispatch;
        offer.reviewStatus = decision;
        offer.dispatchStatus = decision;
        offer.reviewedBy = new Types.ObjectId(admin.id);
        offer.reviewedByName = admin.fullName;
        offer.reviewedAt = new Date();
        offer.reviewRemarks = reasonOrRemarks;

        if (decision === "REJECTED") {
            offer.status = "REJECTED";
            offer.rejectionReason = reasonOrRemarks;
            if (offer.bookingId) {
                await BookingModel.updateOne(
                    { bookingId: offer.bookingId, status: "REQUESTED" },
                    {
                        $set: { status: "CANCELLED" },
                        $push: {
                            timeline: {
                                status: "CANCELLED",
                                timestamp: new Date(),
                                note: `Rejected by Admin: ${reasonOrRemarks}`,
                            },
                        },
                    }
                );
            }
        } else if (decision === "NEEDS_CLARIFICATION") {
            offer.clarificationNote = reasonOrRemarks;
        }

        offer.history = offer.history || [];
        offer.history.push({
            previousState: prevState,
            nextState: decision,
            actorId: new Types.ObjectId(admin.id),
            actorRole: "admin",
            actorName: admin.fullName,
            reason: reasonOrRemarks || `Admin ${decision.toLowerCase()}`,
            timestamp: new Date(),
        });
        await offer.save();

        await recordAuditLog({
            admin,
            action: `SERVICE_REQUEST_${decision}`,
            module: "Service Requests",
            recordId: offer.offerId,
            reason: reasonOrRemarks || `Admin marked service request as ${decision}`,
            details: { previousState: prevState, nextState: decision },
            ip,
        });

        await notifyCustomer({
            customerId: offer.customerId,
            offerId: offer.offerId,
            title:
                decision === "APPROVED"
                    ? `Service Request ${offer.offerId} Approved`
                    : decision === "REJECTED"
                      ? `Service Request ${offer.offerId} Rejected`
                      : `Clarification Requested for ${offer.offerId}`,
            message:
                decision === "APPROVED"
                    ? `Your request for ${offer.serviceName} has been approved and is ready for provider matching.`
                    : decision === "REJECTED"
                      ? `Your request ${offer.offerId} was not approved. Reason: ${reasonOrRemarks}`
                      : `Admin requested clarification on ${offer.offerId}: ${reasonOrRemarks}`,
            eventKey: `review_${decision.toLowerCase()}`,
        });

        return offer.toObject();
    }

    async findEligibleProviders(
        offerId: string,
        filters?: { search?: string; availableOnly?: boolean }
    ) {
        const offer: any = await ServiceOfferModel.findOne({ offerId }).lean();
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }

        const providerQuery: Record<string, unknown> = {
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        };
        if (filters?.availableOnly) {
            providerQuery["providerProfile.isAvailable"] = true;
        }
        if (filters?.search?.trim()) {
            const regex = new RegExp(escapeRegex(filters.search.trim()), "i");
            providerQuery.$or = [
                { fullName: regex },
                { "providerProfile.mainCategory": regex },
                { "providerProfile.skills": regex },
                { "providerProfile.serviceArea": regex },
                { "location.city": regex },
            ];
        }

        const [providers, conflictingBookings, activeEngagements] = await Promise.all([
            UserModel.find(providerQuery)
                .select("fullName mobile location providerProfile")
                .lean(),
            BookingModel.find({
                scheduledDate: offer.requestedDate,
                scheduledTime: offer.preferredTime,
                status: {
                    $in: [
                        "PROVIDER_ASSIGNED",
                        "PROVIDER_ACCEPTED",
                        "PROVIDER_EN_ROUTE",
                        "PROVIDER_ARRIVED",
                        "SERVICE_STARTED",
                    ],
                },
            } as Record<string, any>)
                .select("providerId")
                .lean(),
            canQueryModel(OngoingEngagementModel)
                ? OngoingEngagementModel.find({
                      status: "ACTIVE",
                  })
                      .select("providerId agreedFrequency startDate endDate durationType recurringSchedule")
                      .lean()
                : Promise.resolve([]),
        ]);

        const busySet = new Set(conflictingBookings.map((b: any) => String(b.providerId)));
        const offerStartMins = parseTimeToMinutes(offer.preferredTime);
        const ongoingBusySet = new Set<string>();
        if (offerStartMins !== null) {
            const offerDurationMins = await resolveOneTimeServiceDurationMinutes({
                serviceName: offer.serviceName,
                category: offer.category,
            });
            const offerEndMins = offerStartMins + offerDurationMins;
            for (const eng of activeEngagements as any[]) {
                const occ = getEngagementOccurrenceForDate(eng, offer.requestedDate);
                if (occ && intervalsOverlap(offerStartMins, offerEndMins, occ.startMinutes, occ.endMinutes)) {
                    ongoingBusySet.add(String(eng.providerId));
                }
            }
        }

        return providers
            .map((p: any) => {
                const pp = p.providerProfile || {};
                const catMatch =
                    (pp.mainCategory || "").toLowerCase() === (offer.category || "").toLowerCase() ||
                    (pp.additionalCategories || []).some(
                        (c: string) => c.toLowerCase() === (offer.category || "").toLowerCase()
                    );

                let distanceKm: number | null = null;
                const provCoords = pp.coordinates?.coordinates;
                if (
                    typeof offer.latitude === "number" &&
                    typeof offer.longitude === "number" &&
                    Array.isArray(provCoords) &&
                    provCoords.length === 2
                ) {
                    distanceKm = haversineKm(
                        offer.latitude,
                        offer.longitude,
                        provCoords[1],
                        provCoords[0]
                    );
                }

                const scheduleAvailable = isProviderAvailableForSlot(
                    pp,
                    offer.requestedDate,
                    offer.preferredTime,
                    offer.urgency
                );

                return {
                    id: String(p._id),
                    name: p.fullName,
                    mobile: p.mobile,
                    category: pp.mainCategory || "General",
                    skills: pp.skills || [],
                    area: pp.serviceArea || p.location?.city || "Dinhata",
                    yearsExperience: pp.yearsExperience || 0,
                    averageRating: pp.averageRating || 5.0,
                    isAvailable: pp.isAvailable !== false,
                    scheduleAvailable,
                    hasConflict:
                        busySet.has(String(p._id)) ||
                        ongoingBusySet.has(String(p._id)) ||
                        !scheduleAvailable,
                    categoryMatch: catMatch,
                    distanceKm,
                };
            })
            .sort((a, b) => {
                if (a.categoryMatch !== b.categoryMatch) return a.categoryMatch ? -1 : 1;
                if (a.hasConflict !== b.hasConflict) return a.hasConflict ? 1 : -1;
                if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
                if (a.distanceKm !== null && b.distanceKm !== null) {
                    return a.distanceKm - b.distanceKm;
                }
                return b.averageRating - a.averageRating;
            });
    }

    async startOrRetryMatching(
        offerId: string,
        admin: { id: string; fullName: string; email: string },
        requestedRound?: number,
        ip = "127.0.0.1"
    ) {
        const offer: any = await ServiceOfferModel.findOne({ offerId });
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }

        const ds = deriveDispatchStatus(offer);
        if (["REJECTED", "CANCELLED", "PROVIDER_ACCEPTED", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "CUSTOMER_CONFIRMED"].includes(ds)) {
            throw new ApiError(
                409,
                "MATCHING_NOT_ALLOWED",
                `Cannot run provider matching in ${ds} state.`
            );
        }
        if (offer.reviewStatus === "REJECTED" || ds === "PENDING_REVIEW") {
            throw new ApiError(
                409,
                "APPROVAL_REQUIRED",
                "Approve the service request before starting provider matching."
            );
        }

        const prefs = await getPlatformPreferences().catch(() => null);
        const batchSize = prefs?.matching?.maxDispatchCandidates ?? 5;
        const timeoutSeconds = prefs?.matching?.providerTimeoutSeconds ?? 300;
        const roundNum = Math.min(3, Math.max(1, requestedRound || (offer.matchingMeta?.currentRound ?? 1)));
        const band = RADIUS_BANDS[roundNum - 1];

        const candidates = await this.findEligibleProviders(offerId, { availableOnly: true });
        const eligible = candidates.filter((c) => {
            if (!c.categoryMatch || c.hasConflict) return false;
            if (c.distanceKm !== null && c.distanceKm > band.maxKm) return false;
            return true;
        });

        const selected = eligible.slice(0, batchSize);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + Math.max(timeoutSeconds, 300) * 1000);

        if (selected.length === 0) {
            const prev = ds;
            offer.status = "NO_MATCH";
            offer.dispatchStatus = "NO_MATCH";
            offer.matchingMeta = {
                candidatesEvaluated: candidates.length,
                radiusTierKm: band.maxKm,
                currentRound: roundNum,
                noMatchReason: `No available KYC-verified ${offer.category} providers found in Round ${roundNum} (${band.minKm}–${band.maxKm} km).`,
            };
            offer.history = offer.history || [];
            offer.history.push({
                previousState: prev,
                nextState: "NO_MATCH",
                actorId: new Types.ObjectId(admin.id),
                actorRole: "admin",
                actorName: admin.fullName,
                reason: offer.matchingMeta.noMatchReason,
                timestamp: now,
            });
            await offer.save();

            await recordAuditLog({
                admin,
                action: "SERVICE_REQUEST_NO_MATCH",
                module: "Service Requests",
                recordId: offer.offerId,
                reason: offer.matchingMeta.noMatchReason,
                ip,
            });

            return offer.toObject();
        }

        const existingOfferSet = new Set(
            (offer.dispatchOffers || []).map((d: any) => String(d.providerId))
        );

        for (const prov of selected) {
            if (!existingOfferSet.has(prov.id)) {
                offer.dispatchOffers.push({
                    providerId: new Types.ObjectId(prov.id),
                    providerName: prov.name,
                    distanceKm: prov.distanceKm ?? undefined,
                    roundBand: roundNum,
                    sentAt: now,
                    expiresAt,
                    status: "PENDING",
                });
            }

            await ProviderNotificationModel.create({
                recipientId: new Types.ObjectId(prov.id),
                type: "OFFER",
                title: `New Service Offer (${offer.offerId})`,
                message: `${offer.serviceName} in ${offer.address} on ${offer.requestedDate} (${offer.preferredTime}).`,
                link: "/provider/requests",
            }).catch(() => {});
        }

        // Keep top candidate in providerId for legacy single-offer queries while dispatchStatus is OFFER_SENT
        if (!offer.providerId && selected[0]) {
            offer.providerId = new Types.ObjectId(selected[0].id);
        }
        const prev = ds;
        offer.status = "PENDING";
        offer.dispatchStatus = "OFFER_SENT";
        offer.expiresAt = expiresAt;
        offer.matchingMeta = {
            candidatesEvaluated: candidates.length,
            radiusTierKm: band.maxKm,
            currentRound: roundNum,
            providerAssignedName: undefined,
            noMatchReason: undefined,
        };
        offer.history = offer.history || [];
        offer.history.push({
            previousState: prev,
            nextState: "OFFER_SENT",
            actorId: new Types.ObjectId(admin.id),
            actorRole: "admin",
            actorName: admin.fullName,
            reason: `Round ${roundNum} (${band.minKm}–${band.maxKm} km): sent offers to ${selected.length} verified provider(s).`,
            timestamp: now,
        });
        await offer.save();

        await recordAuditLog({
            admin,
            action: "START_PROVIDER_MATCHING",
            module: "Service Requests",
            recordId: offer.offerId,
            reason: `Sent offers to ${selected.length} provider(s) in Round ${roundNum} (${band.maxKm} km)`,
            ip,
        });

        return offer.toObject();
    }

    async manualAssignProvider(
        offerId: string,
        admin: { id: string; fullName: string; email: string },
        providerId: string,
        mode: "OFFER" | "ASSIGN" = "ASSIGN",
        ip = "127.0.0.1"
    ) {
        const offer: any = await ServiceOfferModel.findOne({ offerId });
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }
        if (["REJECTED", "CANCELLED"].includes(deriveDispatchStatus(offer))) {
            throw new ApiError(
                409,
                "DISPATCH_BLOCKED",
                "Cannot assign a provider to a rejected or cancelled request."
            );
        }

        const provider = await UserModel.findOne({
            _id: providerId,
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        }).lean();

        if (!provider) {
            throw new ApiError(
                404,
                "PROVIDER_NOT_ELIGIBLE",
                "Selected provider must have an active, approved, KYC-verified account."
            );
        }

        const now = new Date();
        const prev = deriveDispatchStatus(offer);

        const applyAssignment = async (session?: mongoose.ClientSession) => {
            if (mode === "ASSIGN") {
                await acquireProviderScheduleLock(provider._id, session);
                if (canQueryModel(UserModel)) {
                    const freshProvider: any = await UserModel.findById(provider._id)
                        .select("providerProfile")
                        .session(session || null)
                        .lean();
                    if (
                        freshProvider?.providerProfile &&
                        !isProviderAvailableForSlot(
                            freshProvider.providerProfile,
                            offer.requestedDate,
                            offer.preferredTime,
                            offer.urgency
                        )
                    ) {
                        throw new ApiError(
                            409,
                            "BOOKING_CONFLICT",
                            `Provider is unavailable on ${offer.requestedDate} at ${offer.preferredTime} due to working hours or unavailable exceptions.`
                        );
                    }
                }
                const slotConflict = await checkOneTimeSlotConflicts(
                    {
                        providerId: provider._id,
                        scheduledDate: offer.requestedDate,
                        scheduledTime: offer.preferredTime,
                        durationMinutes: offer.durationMinutes,
                        serviceName: offer.serviceName,
                        category: offer.category,
                        excludeBookingId: offer.bookingId || undefined,
                    },
                    session
                );
                if (slotConflict.hasConflict) {
                    throw new ApiError(
                        409,
                        "BOOKING_CONFLICT",
                        slotConflict.reason ||
                            `Provider has a scheduling conflict on ${offer.requestedDate} at ${offer.preferredTime}.`
                    );
                }
            }

            offer.providerId = provider._id;
            offer.reviewStatus = "APPROVED";
            offer.reviewedBy = offer.reviewedBy || new Types.ObjectId(admin.id);
            offer.reviewedByName = offer.reviewedByName || admin.fullName;
            offer.reviewedAt = offer.reviewedAt || now;

            if (mode === "OFFER") {
                const expiresAt = new Date(now.getTime() + 15 * 60_000);
                offer.status = "PENDING";
                offer.dispatchStatus = "OFFER_SENT";
                offer.expiresAt = expiresAt;
                offer.dispatchOffers = offer.dispatchOffers || [];
                offer.dispatchOffers.push({
                    providerId: provider._id,
                    providerName: provider.fullName,
                    roundBand: 1,
                    sentAt: now,
                    expiresAt,
                    status: "PENDING",
                });
                offer.matchingMeta = {
                    candidatesEvaluated: (offer.matchingMeta?.candidatesEvaluated || 0) + 1,
                    radiusTierKm: offer.matchingMeta?.radiusTierKm ?? 10,
                    currentRound: offer.matchingMeta?.currentRound ?? 1,
                };
            } else {
                offer.status = "ACCEPTED";
                offer.dispatchStatus = "ASSIGNED";
                offer.matchingMeta = {
                    candidatesEvaluated: (offer.matchingMeta?.candidatesEvaluated || 0) + 1,
                    radiusTierKm: offer.matchingMeta?.radiusTierKm ?? 10,
                    currentRound: offer.matchingMeta?.currentRound ?? 1,
                    providerAssignedName: provider.fullName,
                };
                if (Array.isArray(offer.dispatchOffers)) {
                    offer.dispatchOffers = offer.dispatchOffers.map((d: any) => ({
                        ...d,
                        status:
                            String(d.providerId) === String(provider._id)
                                ? "ACCEPTED"
                                : d.status === "PENDING"
                                  ? "CLOSED"
                                  : d.status,
                    }));
                }

                const existingBooking =
                    (offer.bookingId
                        ? await BookingModel.findOne({ bookingId: offer.bookingId })
                              .session(session || null)
                        : null) ||
                    (await BookingModel.findOne({ offerId: offer.offerId }).session(
                        session || null
                    ));

                const prefs = await getPlatformPreferences().catch(() => null);
                const commissionRate = prefs?.commission?.standardCommissionPercent ?? 10;
                const cat = await categoryService
                    .getCategoryBySlugOrId(String(offer.category || ""))
                    .catch(() => null);
                const amount =
                    offer.budget ?? existingBooking?.amount ?? cat?.startingPrice ?? 350;
                const commission = Math.round((amount * commissionRate) / 100);
                const providerNet = amount - commission;

                if (existingBooking) {
                    existingBooking.providerId = provider._id;
                    existingBooking.amount = amount;
                    existingBooking.commission = commission;
                    existingBooking.providerNet = providerNet;
                    existingBooking.status = "PROVIDER_ASSIGNED";
                    if (!existingBooking.serviceOtp) {
                        existingBooking.serviceOtp = `${Math.floor(1000 + Math.random() * 9000)}`;
                    }
                    existingBooking.timeline.push({
                        status: "PROVIDER_ASSIGNED",
                        timestamp: now,
                        note: `Manually assigned to ${provider.fullName} by Admin.`,
                    });
                    await existingBooking.save(session ? { session } : undefined);
                    offer.bookingId = existingBooking.bookingId;
                } else {
                    const createdBookings = await BookingModel.create(
                        [
                            {
                                bookingId: `BK-${Math.floor(100000 + Math.random() * 900000)}`,
                                offerId: offer.offerId,
                                providerId: provider._id,
                                customerId: offer.customerId,
                                customerName: offer.customerName,
                                customerPhone: offer.customerPhone,
                                serviceName: offer.serviceName,
                                category: offer.category,
                                address: offer.address,
                                scheduledDate: offer.requestedDate,
                                scheduledTime: offer.preferredTime,
                                amount,
                                commission,
                                providerNet,
                                paymentMethod: "CASH",
                                paymentStatus: "PENDING",
                                status: "PROVIDER_ASSIGNED",
                                serviceOtp: `${Math.floor(1000 + Math.random() * 9000)}`,
                                timeline: [
                                    {
                                        status: "PROVIDER_ASSIGNED",
                                        timestamp: now,
                                        note: `Manually assigned to ${provider.fullName} by Admin.`,
                                    },
                                ],
                            },
                        ],
                        session ? { session } : undefined
                    );
                    offer.bookingId = createdBookings[0].bookingId;
                }
            }

            offer.history = offer.history || [];
            offer.history.push({
                previousState: prev,
                nextState: offer.dispatchStatus,
                actorId: new Types.ObjectId(admin.id),
                actorRole: "admin",
                actorName: admin.fullName,
                reason:
                    mode === "OFFER"
                        ? `Sent direct offer to ${provider.fullName}`
                        : `Manually assigned ${provider.fullName}`,
                timestamp: now,
            });
            await offer.save(session ? { session } : undefined);
        };

        if (mode === "ASSIGN" && ServiceOfferModel.db.readyState === 1) {
            const session = await mongoose.startSession();
            try {
                await session.withTransaction(async () => {
                    await applyAssignment(session);
                });
            } finally {
                await session.endSession();
            }
        } else {
            await applyAssignment();
        }

        await ProviderNotificationModel.create({
            recipientId: provider._id,
            type: mode === "OFFER" ? "OFFER" : "BOOKING",
            title:
                mode === "OFFER"
                    ? `Direct Service Offer (${offer.offerId})`
                    : `Booking Assigned (${offer.bookingId || offer.offerId})`,
            message: `${offer.serviceName} for ${offer.customerName} at ${offer.address} on ${offer.requestedDate}.`,
            link: mode === "OFFER" ? "/provider/requests" : "/provider/bookings",
        }).catch(() => {});

        if (mode === "ASSIGN") {
            await notifyCustomer({
                customerId: offer.customerId,
                offerId: offer.offerId,
                title: `Provider Assigned for ${offer.offerId}`,
                message: `${provider.fullName} has been assigned to your ${offer.serviceName} request for ${offer.requestedDate}.`,
                eventKey: `assigned_${provider._id}`,
            });
        }

        await recordAuditLog({
            admin,
            action: mode === "OFFER" ? "MANUAL_SEND_SERVICE_OFFER" : "MANUAL_ASSIGN_PROVIDER",
            module: "Service Requests",
            recordId: offer.offerId,
            reason: `${mode === "OFFER" ? "Sent offer" : "Assigned"} ${provider.fullName}`,
            details: { providerId: String(provider._id), bookingId: offer.bookingId },
            ip,
        });

        return offer.toObject();
    }

    async cancelRequest(
        offerId: string,
        admin: { id: string; fullName: string; email: string },
        reason: string,
        ip = "127.0.0.1"
    ) {
        const offer: any = await ServiceOfferModel.findOne({ offerId });
        if (!offer) {
            throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
        }
        const prev = deriveDispatchStatus(offer);
        if (["COMPLETED", "CUSTOMER_CONFIRMED", "CANCELLED"].includes(prev)) {
            throw new ApiError(409, "CANNOT_CANCEL", `Cannot cancel request in ${prev} state.`);
        }

        offer.status = "CANCELLED";
        offer.dispatchStatus = "CANCELLED";
        if (Array.isArray(offer.dispatchOffers)) {
            offer.dispatchOffers = offer.dispatchOffers.map((d: any) => ({
                ...d,
                status: d.status === "PENDING" ? "CLOSED" : d.status,
            }));
        }
        offer.history = offer.history || [];
        offer.history.push({
            previousState: prev,
            nextState: "CANCELLED",
            actorId: new Types.ObjectId(admin.id),
            actorRole: "admin",
            actorName: admin.fullName,
            reason,
            timestamp: new Date(),
        });
        await offer.save();

        if (offer.bookingId) {
            await BookingModel.updateOne(
                { bookingId: offer.bookingId, status: { $in: ["REQUESTED", "PROVIDER_ASSIGNED"] } },
                {
                    $set: { status: "CANCELLED" },
                    $push: {
                        timeline: {
                            status: "CANCELLED",
                            timestamp: new Date(),
                            note: `Cancelled by Admin: ${reason}`,
                        },
                    },
                }
            );
        }

        await recordAuditLog({
            admin,
            action: "CANCEL_SERVICE_REQUEST",
            module: "Service Requests",
            recordId: offer.offerId,
            reason,
            ip,
        });

        await notifyCustomer({
            customerId: offer.customerId,
            offerId: offer.offerId,
            title: `Service Request ${offer.offerId} Cancelled`,
            message: `Your service request ${offer.offerId} was cancelled. Reason: ${reason}`,
            eventKey: "admin_cancelled",
        });

        return offer.toObject();
    }
}

export const adminServiceRequestService = new AdminServiceRequestService();
