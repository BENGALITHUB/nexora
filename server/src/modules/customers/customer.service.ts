import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { normalizeIndianMobile } from "../../utils/normalization.js";
import {
    CLOUDINARY_FOLDERS,
} from "../../utils/cloudinary.js";
import { validateMagicBytes, cleanupTempFile } from "../../middleware/upload.js";
import { uploadAndPersistMedia } from "../media/media.service.js";
import {
    DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE,
    evaluateBookingChatAccess,
    extractBookingIdFromConversation,
} from "./chatPolicy.js";
import {
    emitChatMessage,
    emitChatRead,
    emitCustomerNotificationRead,
    emitProviderScheduleUpdated,
} from "../../socket/chatEmitter.js";
import { createCustomerNotification } from "./notificationDispatcher.js";
import { supportTicketService } from "../support/supportTicket.service.js";
import {
    BOOKING_STATUSES,
    PLATFORM_COMMISSION_PERCENT,
} from "../providers/provider.constants.js";
import { getPlatformPreferences } from "../admin/platformPreferences.model.js";
import { categoryService } from "../categories/category.service.js";
import { OngoingEngagementModel } from "../ongoingEnquiries/ongoingEngagement.model.js";
import {
    canQueryModel,
    getEngagementOccurrenceForDate,
    intervalsOverlap,
    parseTimeToMinutes,
    resolveOneTimeServiceDurationMinutes,
} from "../ongoingEnquiries/recurringSchedule.service.js";
import {
    haversineDistanceKm,
    validateProviderServiceArea,
    locationService,
    resolveKnownCoordinates,
} from "../locations/location.service.js";
import { UserModel, resolveProviderDisplayName } from "../users/user.model.js";
import { isProviderAvailableForSlot } from "../providers/provider.service.js";
import { extractCustomerStartJobOtpView } from "../providers/startJobOtp.service.js";
import {
    ServiceOfferModel,
    BookingModel,
    ProviderNotificationModel,
    SupportTicketModel,
} from "../providers/provider.model.js";
import {
    ManpowerRequirementModel,
    CustomerReviewModel,
    CustomerMessageModel,
    SavedAddressModel,
    CustomerNotificationModel,
} from "./customer.model.js";
import { reviewService } from "../reviews/review.service.js";

const ACTIVE_BOOKING_STATUSES = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
];

const COMPLETED_BOOKING_STATUSES = [
    "SERVICE_COMPLETED",
    "CUSTOMER_CONFIRMED",
    "PAYMENT_COMPLETED",
    "RATING_COMPLETED",
];

export const CUSTOMER_CANCELLABLE_BOOKING_STATUSES = [
    "REQUESTED",
    "PROVIDER_ASSIGNED",
    "PROVIDER_ACCEPTED",
];

export const ADMIN_CANCELLATION_REQUIRED_BOOKING_STATUSES = [
    "PROVIDER_EN_ROUTE",
    "PROVIDER_ARRIVED",
    "SERVICE_STARTED",
];

const PROVIDER_BOOKING_POPULATE =
    "fullName mobile profilePhoto location.city providerProfile.organizationName providerProfile.mainCategory providerProfile.averageRating providerProfile.yearsExperience providerProfile.serviceArea";

function escapeRegex(input: string): string {
    return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toCustomerProfileDto(
    user: any,
    stats: {
        totalBookings: number;
        activeBookings: number;
        completedServices: number;
        pendingRequests: number;
    }
) {
    const cp = (user.customerProfile || {}) as Record<string, any>;
    return {
        id: user.id as string,
        fullName: user.fullName || "",
        email: user.email || "",
        mobile: user.mobile || "",
        role: user.role,
        status: user.status,
        emailVerified: Boolean(user.emailVerified),
        phoneVerified: Boolean(user.phoneVerified),
        profilePhoto: user.profilePhoto?.secureUrl || "",
        location: {
            address: user.location?.address || "",
            city: user.location?.city || "",
            district: user.location?.district || "",
            state: user.location?.state || "",
            pinCode: user.location?.pinCode || "",
        },
        createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : "",
        stats,
        preferences: {
            smsUpdates: cp.smsUpdates ?? true,
            otpAlerts: cp.otpAlerts ?? true,
            promoNotifications: cp.promoNotifications ?? false,
            language: cp.language === "bn" ? "bn" : "en",
            preferredLocation: cp.preferredLocation || "",
        },
    };
}

function formatBookingDto(
    b: any,
    reviewedSet?: Set<string>,
    extra?: { subcategory?: string; description?: string },
    authenticatedCustomerId?: string
) {
    const prov = b.providerId && typeof b.providerId === "object" && "fullName" in b.providerId
        ? b.providerId
        : null;
    const providerId = prov ? String(prov._id) : b.providerId ? String(b.providerId) : "";
    const pp = (prov?.providerProfile || {}) as Record<string, any>;
    const timeline = Array.isArray(b.timeline)
        ? b.timeline.map((t: any) => ({
              status: t.status,
              timestamp: t.timestamp ? new Date(t.timestamp).toISOString() : "",
              note: t.note || "",
          }))
        : [];

    const canCancel = CUSTOMER_CANCELLABLE_BOOKING_STATUSES.includes(b.status);
    const requiresAdminCancellation = ADMIN_CANCELLATION_REQUIRED_BOOKING_STATUSES.includes(
        b.status
    );
    const cancellationPolicyNote = canCancel
        ? "Eligible for customer cancellation before provider arrival."
        : requiresAdminCancellation
          ? "After PROVIDER_ARRIVED, cancellation must be handled by Admin. Contact NEXORA Support."
          : b.status === "CANCELLED"
            ? "This booking has been cancelled."
            : "Completed bookings cannot be cancelled.";

    const cancelledTimelineEntry = [...timeline]
        .reverse()
        .find((entry) => entry.status === "CANCELLED");
    const cancellationDetails =
        b.status === "CANCELLED" || b.cancellation?.reason
            ? {
                  reason:
                      b.cancellation?.reason ||
                      cancelledTimelineEntry?.note ||
                      "Cancelled",
                  cancelledBy: b.cancellation?.cancelledBy || "customer",
                  cancelledAt: b.cancellation?.cancelledAt
                      ? new Date(b.cancellation.cancelledAt).toISOString()
                      : cancelledTimelineEntry?.timestamp || undefined,
              }
            : undefined;

    return {
        id: String(b._id),
        bookingId: b.bookingId,
        offerId: b.offerId || undefined,
        serviceName: b.serviceName,
        category: b.category,
        subcategory: extra?.subcategory || undefined,
        description: extra?.description || undefined,
        providerId,
        providerName:
            (prov ? resolveProviderDisplayName(prov) : null) ||
            (b.status === "REQUESTED"
                ? "Awaiting Provider Assignment"
                : "Assigned Provider"),
        providerPhone: prov?.mobile || "",
        providerPhoto: prov?.profilePhoto?.secureUrl || "",
        providerCategory: pp.mainCategory || b.category || "",
        providerRating:
            typeof pp.averageRating === "number"
                ? Number(pp.averageRating.toFixed(1))
                : undefined,
        providerExperience:
            typeof pp.yearsExperience === "number" ? pp.yearsExperience : undefined,
        providerServiceArea: pp.serviceArea || prov?.location?.city || "",
        scheduledDate: b.scheduledDate,
        scheduledTime: b.scheduledTime,
        address: b.address,
        amount: b.amount,
        commission: b.commission ?? 0,
        providerNet: b.providerNet ?? b.amount,
        paymentMethod: b.paymentMethod,
        paymentStatus: b.paymentStatus,
        settlementStatus: b.settlementStatus || "PENDING",
        adminPaymentVerified: Boolean(b.adminPaymentVerified),
        adminPaymentVerifiedAt: b.adminPaymentVerifiedAt
            ? new Date(b.adminPaymentVerifiedAt).toISOString()
            : undefined,
        paidAt: b.paidAt ? new Date(b.paidAt).toISOString() : undefined,
        transactionRef: b.transactionRef || undefined,
        confirmedAt: b.confirmedAt ? new Date(b.confirmedAt).toISOString() : undefined,
        serviceOtp: (() => {
            const view = extractCustomerStartJobOtpView(b, authenticatedCustomerId);
            if (view) return view.otp;
            if (b.startJobOtp?.otpId) return undefined;
            return b.serviceOtp && b.serviceOtp !== "4920" ? b.serviceOtp : undefined;
        })(),
        startJobOtp: (() => {
            const view = extractCustomerStartJobOtpView(b, authenticatedCustomerId);
            if (!view) return undefined;
            return {
                expiresAt: view.expiresAt,
                generatedAt: view.generatedAt,
                attemptsRemaining: view.attemptsRemaining,
            };
        })(),
        status: b.status,
        hasReview: reviewedSet ? reviewedSet.has(b.bookingId) : b.status === "RATING_COMPLETED",
        canCancel,
        requiresAdminCancellation,
        cancellationPolicyNote,
        cancellationDetails,
        timeline,
        createdAt: b.createdAt ? new Date(b.createdAt).toISOString() : "",
    };
}

function formatLocalYmd(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function validateFuturePreferredSchedule(
    preferredDate: string,
    preferredTime: string,
    urgency: string,
    now: Date = new Date()
): void {
    const dateRaw = preferredDate.trim();
    const timeRaw = preferredTime.trim();
    const isImmediate =
        urgency === "IMMEDIATE" ||
        urgency === "EMERGENCY" ||
        /immediate|asap|within 45 mins/i.test(timeRaw);

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
        const [yStr, mStr, dStr] = dateRaw.split("-");
        const year = Number(yStr);
        const month = Number(mStr);
        const day = Number(dStr);
        const parsed = new Date(year, month - 1, day);
        if (
            parsed.getFullYear() !== year ||
            parsed.getMonth() !== month - 1 ||
            parsed.getDate() !== day
        ) {
            throw new ApiError(400, "INVALID_DATE", "Please provide a valid calendar date.");
        }

        const todayYmd = formatLocalYmd(now);
        if (dateRaw < todayYmd) {
            throw new ApiError(
                400,
                "PAST_DATE_TIME",
                "Preferred service date cannot be in the past."
            );
        }

        if (dateRaw === todayYmd && !isImmediate) {
            const hhmm = timeRaw.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
            if (hhmm) {
                const target = new Date(
                    year,
                    month - 1,
                    day,
                    Number(hhmm[1]),
                    Number(hhmm[2]),
                    0,
                    0
                );
                if (target.getTime() < now.getTime() - 60_000) {
                    throw new ApiError(
                        400,
                        "PAST_DATE_TIME",
                        "Preferred service time cannot be in the past. Pick a future time today or another date."
                    );
                }
            } else {
                const nowMinutes = now.getHours() * 60 + now.getMinutes();
                if (/morning/i.test(timeRaw) && nowMinutes >= 12 * 60) {
                    throw new ApiError(
                        400,
                        "PAST_DATE_TIME",
                        "Morning time slot has already passed for today."
                    );
                }
                if (/afternoon/i.test(timeRaw) && nowMinutes >= 16 * 60) {
                    throw new ApiError(
                        400,
                        "PAST_DATE_TIME",
                        "Afternoon time slot has already passed for today."
                    );
                }
                if (/evening/i.test(timeRaw) && nowMinutes >= 20 * 60) {
                    throw new ApiError(
                        400,
                        "PAST_DATE_TIME",
                        "Evening time slot has already passed for today."
                    );
                }
            }
        }
    }
}

function isRequestCancellable(status: string, bookingStatus?: string): boolean {
    if (["PENDING", "MATCHING", "NO_MATCH"].includes(status)) {
        return !bookingStatus || !["SERVICE_STARTED", ...COMPLETED_BOOKING_STATUSES, "CANCELLED"].includes(bookingStatus);
    }
    if (status === "ACCEPTED") {
        return Boolean(
            bookingStatus &&
                ["REQUESTED", "PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"].includes(bookingStatus)
        );
    }
    return false;
}

function formatServiceOfferDto(offer: any, bookingStatus?: string) {
    const prov = offer.providerId && typeof offer.providerId === "object" && "fullName" in offer.providerId
        ? offer.providerId
        : null;
    const pp = (prov?.providerProfile || {}) as Record<string, any>;
    const resolvedBookingStatus = bookingStatus || (offer.bookingId ? "REQUESTED" : undefined);

    return {
        id: String(offer._id),
        offerId: offer.offerId,
        bookingId: offer.bookingId || undefined,
        bookingStatus: resolvedBookingStatus,
        serviceName: offer.serviceName,
        category: offer.category,
        subcategory: offer.subcategory || undefined,
        description: offer.description,
        address: offer.address,
        city: offer.city || undefined,
        pinCode: offer.pinCode || undefined,
        distanceKm: typeof offer.distanceKm === "number" ? offer.distanceKm : undefined,
        urgency: offer.urgency,
        requestedDate: offer.requestedDate,
        preferredTime: offer.preferredTime,
        budget: typeof offer.budget === "number" ? offer.budget : undefined,
        createdAt: offer.createdAt ? new Date(offer.createdAt).toISOString() : "",
        status: offer.status,
        canCancel: isRequestCancellable(offer.status, resolvedBookingStatus),
        mediaAttachments: Array.isArray(offer.mediaAttachments)
            ? offer.mediaAttachments.map((m: any) => ({
                  publicId: m.publicId,
                  secureUrl: m.secureUrl,
                  resourceType: m.resourceType || "image",
                  format: m.format || undefined,
                  originalName: m.originalName || undefined,
              }))
            : [],
        questionResponses: Array.isArray(offer.questionResponses)
            ? offer.questionResponses
            : [],
        matchingMeta: offer.matchingMeta
            ? {
                  candidatesEvaluated: offer.matchingMeta.candidatesEvaluated ?? 0,
                  radiusTierKm: offer.matchingMeta.radiusTierKm ?? 10,
                  providerAssignedName: offer.matchingMeta.providerAssignedName || undefined,
                  noMatchReason: offer.matchingMeta.noMatchReason || undefined,
              }
            : undefined,
        matchedProvider:
            (offer.status === "ACCEPTED" || offer.status === "PENDING") && prov
                ? {
                      id: String(prov._id),
                      name: prov.fullName,
                      phone: offer.status === "ACCEPTED" ? prov.mobile || "" : "",
                      rating: typeof pp.averageRating === "number" ? pp.averageRating : 0,
                  }
                : undefined,
    };
}

export class CustomerService {
    /**
     * Get authenticated Customer profile, dashboard statistics & upcoming activities
     */
    async getCustomerOverview(userId: string) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
        }

        const overviewBookingsQuery = BookingModel.find({ customerId: user._id });
        const overviewBookingsExec =
            typeof (overviewBookingsQuery as any)?.select === "function"
                ? overviewBookingsQuery.select("+startJobOtp.encryptedOtp")
                : overviewBookingsQuery;

        const [bookings, offers, manpowerReqs, reviews] = await Promise.all([
            overviewBookingsExec
                .populate("providerId", "fullName mobile profilePhoto providerProfile.mainCategory")
                .sort({ createdAt: -1 }),
            ServiceOfferModel.find({ customerId: user._id })
                .populate("providerId", "fullName mobile providerProfile.averageRating")
                .sort({ createdAt: -1 }),
            ManpowerRequirementModel.find({ customerId: user._id }).sort({ createdAt: -1 }),
            CustomerReviewModel.find({
                $or: [
                    { reviewerId: user._id, reviewerRole: "customer" },
                    { customerId: user._id, reviewerRole: { $exists: false } },
                ],
            })
                .select("bookingId")
                .lean(),
        ]);

        const reviewedSet = new Set(reviews.map((r) => r.bookingId));

        const totalBookings = bookings.length;
        const activeBookings = bookings.filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status)).length;
        const completedServices = bookings.filter((b) => COMPLETED_BOOKING_STATUSES.includes(b.status)).length;
        const pendingRequests = offers.filter((o) => ["PENDING", "MATCHING"].includes(o.status)).length;

        const stats = {
            totalBookings,
            activeBookings,
            completedServices,
            pendingRequests,
        };

        const upcomingBookings = bookings
            .filter((b) => ACTIVE_BOOKING_STATUSES.includes(b.status))
            .slice(0, 3)
            .map((b) => formatBookingDto(b, reviewedSet, undefined, userId));

        const recentBookings = bookings
            .slice(0, 5)
            .map((b) => formatBookingDto(b, reviewedSet, undefined, userId));

        return {
            customer: toCustomerProfileDto(user, stats),
            stats,
            upcomingBookings,
            recentBookings,
            recentRequests: offers.slice(0, 3).map((o) => formatServiceOfferDto(o)),
            manpowerSummary: {
                totalRequirements: manpowerReqs.length,
                activeRequirements: manpowerReqs.filter(
                    (m) => m.status === "SUBMITTED" || m.status === "UNDER_REVIEW" || m.status === "IN_PROGRESS"
                ).length,
            },
        };
    }

    /**
     * Update authenticated Customer profile details in MongoDB
     */
    async updateCustomerProfile(
        userId: string,
        data: {
            fullName?: string;
            mobile?: string;
            address?: string;
            city?: string;
            district?: string;
            state?: string;
            pinCode?: string;
        }
    ) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
        }

        if (data.mobile) {
            const normalizedMobile = normalizeIndianMobile(data.mobile);
            if (!/^\+91[6-9]\d{9}$/.test(normalizedMobile)) {
                throw new ApiError(
                    400,
                    "VALIDATION_ERROR",
                    "Enter a valid 10-digit Indian mobile number."
                );
            }
            if (normalizedMobile !== user.mobile) {
                const duplicate = await UserModel.exists({
                    mobile: normalizedMobile,
                    _id: { $ne: user._id },
                });
                if (duplicate) {
                    throw new ApiError(409, "DUPLICATE_MOBILE", "This mobile number is already registered.");
                }
                user.mobile = normalizedMobile;
            }
        }

        if (data.fullName) {
            user.fullName = data.fullName;
        }

        user.location = {
            address: data.address ?? user.location?.address ?? "",
            city: data.city ?? user.location?.city ?? "",
            district: data.district ?? user.location?.district ?? "",
            state: data.state ?? user.location?.state ?? "",
            pinCode: data.pinCode ?? user.location?.pinCode ?? "",
        };

        await user.save();

        await createCustomerNotification(
            user._id,
            "SYSTEM",
            "Profile Updated",
            "Your customer profile and primary contact details have been updated.",
            "/customer/profile"
        );

        const overview = await this.getCustomerOverview(userId);
        return overview.customer;
    }

    /**
     * Upload and persist authenticated Customer profile photo
     */
    async uploadCustomerAvatar(userId: string, file: Express.Multer.File) {
        if (!file) {
            throw new ApiError(400, "MISSING_FILE", "Please provide an image file.");
        }

        if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
            throw new ApiError(
                400,
                "CORRUPT_OR_SPOOFED_FILE",
                "The file format does not match a verified image signature."
            );
        }

        try {
            const media = await uploadAndPersistMedia({
                file: file.buffer ? file : file.path,
                folder: CLOUDINARY_FOLDERS.CUSTOMERS,
                usage: "user_avatar",
                originalName: file.originalname,
                isPublic: true,
                deliveryType: "upload",
                relatedEntityId: userId,
                relatedEntityType: "User",
                uploadedBy: userId,
            });

            await UserModel.findByIdAndUpdate(userId, {
                profilePhoto: {
                    publicId: media.publicId,
                    secureUrl: media.secureUrl,
                    resourceType: media.resourceType,
                },
            });

            await createCustomerNotification(
                userId,
                "SYSTEM",
                "Profile Photo Updated",
                "Your profile picture has been uploaded and saved to your account.",
                "/customer/profile"
            );

            const overview = await this.getCustomerOverview(userId);
            return {
                avatarUrl: media.secureUrl,
                publicId: media.publicId,
                customer: overview.customer,
            };
        } finally {
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }
    }

    /**
     * Update authenticated Customer account settings & notification preferences
     */
    async updateCustomerSettings(
        userId: string,
        data: {
            smsUpdates?: boolean;
            otpAlerts?: boolean;
            promoNotifications?: boolean;
            language?: "en" | "bn";
            preferredLocation?: string;
        }
    ) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
        }

        const cp = (user.customerProfile = (user.customerProfile || ({} as any))) as any;
        if (typeof data.smsUpdates === "boolean") cp.smsUpdates = data.smsUpdates;
        if (typeof data.otpAlerts === "boolean") cp.otpAlerts = data.otpAlerts;
        if (typeof data.promoNotifications === "boolean") cp.promoNotifications = data.promoNotifications;
        if (data.language) cp.language = data.language;
        if (typeof data.preferredLocation === "string") cp.preferredLocation = data.preferredLocation;

        await user.save();
        const overview = await this.getCustomerOverview(userId);
        return overview.customer.preferences;
    }

    /**
     * Get supported active service regions configured in PlatformPreferences
     */
    async getAvailableLocations() {
        return locationService.listSupportedRegions();
    }

    /**
     * Get dynamic service catalog categories, subcategories & services
     */
    async getCategories(searchQuery?: string) {
        return categoryService.getActiveCatalogue(searchQuery);
    }

    /**
     * Discover verified, active service providers in MongoDB with eligibility, filters, distance & pagination
     */
    async discoverProfessionals(filter?: {
        category?: string;
        serviceType?: string;
        search?: string;
        maxDistanceKm?: number;
        minRating?: number;
        minExperience?: number;
        availability?: "all" | "available" | "unavailable";
        maxPrice?: number;
        sortBy?: "distance" | "rating" | "experience" | "charges";
        city?: string;
        pinCode?: string;
        location?: string;
        latitude?: number;
        longitude?: number;
        acceptingOngoingEnquiries?: boolean;
        page?: number;
        limit?: number;
    }) {
        const query: Record<string, any> = {
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: { $in: ["approved", null] },
            "providerProfile.kycStatus": "verified",
        };
        if (filter?.acceptingOngoingEnquiries === true) {
            query["providerProfile.acceptingOngoingEnquiries"] = true;
        }

        const rawCategory = (filter?.serviceType || filter?.category || "").trim();
        if (rawCategory && rawCategory.toLowerCase() !== "all") {
            const normalizedCategory = rawCategory.replace(/-/g, " ").trim();
            const safeCategory = new RegExp(`^${escapeRegex(rawCategory)}$`, "i");
            const safeNormalized = new RegExp(`^${escapeRegex(normalizedCategory)}$`, "i");
            const safeContains = new RegExp(escapeRegex(normalizedCategory), "i");
            query.$or = [
                { "providerProfile.mainCategory": safeCategory },
                { "providerProfile.mainCategory": safeNormalized },
                { "providerProfile.additionalCategories": safeCategory },
                { "providerProfile.additionalCategories": safeNormalized },
                { "providerProfile.skills": safeContains },
            ];
        }

        if (filter?.search && filter.search.trim()) {
            const safeSearch = new RegExp(escapeRegex(filter.search.trim()), "i");
            const searchOr = [
                { fullName: safeSearch },
                { "providerProfile.mainCategory": safeSearch },
                { "providerProfile.additionalCategories": safeSearch },
                { "providerProfile.skills": safeSearch },
                { "providerProfile.serviceArea": safeSearch },
                { "location.city": safeSearch },
                { "location.district": safeSearch },
                { "location.pinCode": safeSearch },
            ];
            if (query.$or) {
                query.$and = [{ $or: query.$or }, { $or: searchOr }];
                delete query.$or;
            } else {
                query.$or = searchOr;
            }
        }

        const providers = await UserModel.find(query)
            .sort({ "providerProfile.averageRating": -1, createdAt: -1 })
            .limit(200);

        const page = Math.max(1, Number(filter?.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(filter?.limit) || 9));

        if (providers.length === 0) {
            return {
                items: [],
                pagination: {
                    page,
                    limit,
                    total: 0,
                    totalPages: 1,
                    hasNextPage: false,
                    hasPrevPage: false,
                },
            };
        }

        const providerIds = providers.map((p) => p._id);
        const [reviewStats, bookingStats] = await Promise.all([
            CustomerReviewModel.aggregate([
                {
                    $match: {
                        providerId: { $in: providerIds },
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
            ]),
            BookingModel.aggregate([
                {
                    $match: {
                        providerId: { $in: providerIds },
                        status: { $in: COMPLETED_BOOKING_STATUSES },
                    },
                },
                {
                    $group: {
                        _id: "$providerId",
                        completedCount: { $sum: 1 },
                    },
                },
            ]),
        ]);

        const reviewMap = new Map(reviewStats.map((r) => [String(r._id), r]));
        const bookingMap = new Map(bookingStats.map((b) => [String(b._id), b.completedCount]));

        const customerCoords = resolveKnownCoordinates({
            latitude: filter?.latitude,
            longitude: filter?.longitude,
            pinCode: filter?.pinCode,
            city: filter?.city,
            locationLabel: filter?.location,
        });

        const formatted = providers.map((p) => {
            const pid = p.id ? String(p.id) : String(p._id);
            const pp = (p.providerProfile || {}) as Record<string, any>;
            const rStat = reviewMap.get(pid);
            const completedCount =
                bookingMap.get(pid) ??
                (typeof pp.completedJobsCount === "number" ? pp.completedJobsCount : 0);
            const areaParts = [p.location?.city, p.location?.district].filter(Boolean);

            const providerCoords = resolveKnownCoordinates({
                latitude: (p.location as any)?.latitude,
                longitude: (p.location as any)?.longitude,
                pinCode: p.location?.pinCode,
                city: p.location?.city,
                district: p.location?.district,
                area: pp.serviceArea,
            });

            const distanceKm =
                customerCoords && providerCoords
                    ? haversineDistanceKm(
                          customerCoords.lat,
                          customerCoords.lng,
                          providerCoords.lat,
                          providerCoords.lng
                      )
                    : null;

            const isAvailable =
                pp.isAvailable !== false && pp.availability !== "unavailable";

            return {
                id: pid,
                fullName: resolveProviderDisplayName(p),
                organizationName: pp.organizationName || undefined,
                profilePhoto: p.profilePhoto?.secureUrl || "",
                travelRadiusKm:
                    typeof pp.travelRadiusKm === "number" ? pp.travelRadiusKm : undefined,
                mainCategory: pp.mainCategory || "",
                additionalCategories: Array.isArray(pp.additionalCategories)
                    ? pp.additionalCategories
                    : [],
                skills: Array.isArray(pp.skills) ? pp.skills : [],
                yearsExperience:
                    typeof pp.yearsExperience === "number" ? pp.yearsExperience : 0,
                averageRating: rStat
                    ? Number(rStat.avgRating.toFixed(2))
                    : typeof pp.averageRating === "number" && completedCount > 0
                    ? Number(pp.averageRating.toFixed(2))
                    : 0,
                reviewCount: rStat?.reviewCount || 0,
                completedJobsCount: completedCount,
                expectedCharges:
                    typeof pp.expectedCharges === "number" ? pp.expectedCharges : 0,
                serviceArea: pp.serviceArea || areaParts.join(", ") || "",
                availability: isAvailable ? pp.availability || "available" : "unavailable",
                isAvailable,
                workingStart: pp.workingStart || "",
                workingEnd: pp.workingEnd || "",
                kycVerified: pp.kycStatus === "verified",
                acceptingOngoingEnquiries: pp.acceptingOngoingEnquiries === true,
                distanceKm,
                bio: pp.bio || "",
                location: {
                    city: p.location?.city || "",
                    district: p.location?.district || "",
                    state: p.location?.state || "",
                    pinCode: p.location?.pinCode || "",
                },
            };
        });

        const filtered = formatted.filter((pro) => {
            if (
                typeof filter?.minRating === "number" &&
                filter.minRating > 0 &&
                pro.averageRating < filter.minRating
            ) {
                return false;
            }
            if (
                typeof filter?.minExperience === "number" &&
                filter.minExperience > 0 &&
                pro.yearsExperience < filter.minExperience
            ) {
                return false;
            }
            if (filter?.availability === "available" && !pro.isAvailable) {
                return false;
            }
            if (filter?.availability === "unavailable" && pro.isAvailable) {
                return false;
            }
            if (
                typeof filter?.maxPrice === "number" &&
                filter.maxPrice > 0 &&
                (pro.expectedCharges <= 0 || pro.expectedCharges > filter.maxPrice)
            ) {
                return false;
            }
            if (
                typeof filter?.maxDistanceKm === "number" &&
                filter.maxDistanceKm > 0 &&
                customerCoords &&
                (pro.distanceKm === null || pro.distanceKm > filter.maxDistanceKm)
            ) {
                return false;
            }
            return true;
        });

        const sortBy = filter?.sortBy || (customerCoords ? "distance" : "rating");
        filtered.sort((a, b) => {
            if (sortBy === "distance") {
                const da = a.distanceKm ?? Number.POSITIVE_INFINITY;
                const db = b.distanceKm ?? Number.POSITIVE_INFINITY;
                if (da !== db) return da - db;
                return b.averageRating - a.averageRating;
            }
            if (sortBy === "experience") {
                if (b.yearsExperience !== a.yearsExperience) {
                    return b.yearsExperience - a.yearsExperience;
                }
                return b.averageRating - a.averageRating;
            }
            if (sortBy === "charges") {
                const ca = a.expectedCharges > 0 ? a.expectedCharges : Number.POSITIVE_INFINITY;
                const cb = b.expectedCharges > 0 ? b.expectedCharges : Number.POSITIVE_INFINITY;
                if (ca !== cb) return ca - cb;
                return b.averageRating - a.averageRating;
            }
            if (b.averageRating !== a.averageRating) {
                return b.averageRating - a.averageRating;
            }
            return b.completedJobsCount - a.completedJobsCount;
        });

        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(page, totalPages);
        const offset = (safePage - 1) * limit;
        const items = filtered.slice(offset, offset + limit);

        return {
            items,
            pagination: {
                page: safePage,
                limit,
                total,
                totalPages,
                hasNextPage: safePage < totalPages,
                hasPrevPage: safePage > 1,
            },
        };
    }

    /**
     * Find verified, active service providers in MongoDB (legacy list wrapper)
     */
    async getProfessionals(filter?: {
        category?: string;
        serviceType?: string;
        search?: string;
        maxDistanceKm?: number;
        minRating?: number;
        minExperience?: number;
        availability?: "all" | "available" | "unavailable";
        maxPrice?: number;
        sortBy?: "distance" | "rating" | "experience" | "charges";
        city?: string;
        pinCode?: string;
        location?: string;
        latitude?: number;
        longitude?: number;
        page?: number;
        limit?: number;
    }) {
        const result = await this.discoverProfessionals({
            ...filter,
            limit: filter?.limit ?? 50,
        });
        return result.items;
    }

    /**
     * Get single verified, active provider public discovery profile + real customer reviews
     */
    async getProfessionalById(
        providerId: string,
        locationCtx?: {
            city?: string;
            pinCode?: string;
            location?: string;
            latitude?: number;
            longitude?: number;
        }
    ) {
        if (!Types.ObjectId.isValid(providerId)) {
            throw new ApiError(
                404,
                "PROVIDER_NOT_FOUND",
                "Verified service provider not found."
            );
        }

        const provider = await UserModel.findOne({
            _id: providerId,
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: { $in: ["approved", null] },
            "providerProfile.kycStatus": "verified",
        });

        if (!provider) {
            throw new ApiError(
                404,
                "PROVIDER_NOT_FOUND",
                "Verified service provider not found or not currently active."
            );
        }

        const [reviews, completedBookingsCount] = await Promise.all([
            CustomerReviewModel.find({
                providerId: provider._id,
                moderationStatus: {
                    $in: ["PUBLISHED", "HIDDEN", "FLAGGED", "REVISION_REQUIRED", null],
                },
                $or: [
                    { revieweeRole: "provider" },
                    { reviewerRole: { $exists: false } },
                ],
            })
                .sort({ createdAt: -1 })
                .limit(25)
                .lean(),
            BookingModel.countDocuments({
                providerId: provider._id,
                status: { $in: [...COMPLETED_BOOKING_STATUSES] },
            } as any),
        ]);

        const ratingDistribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        for (const r of reviews) {
            const star = Math.min(5, Math.max(1, Math.round(Number(r.rating || 0)))) as
                | 1
                | 2
                | 3
                | 4
                | 5;
            ratingDistribution[star] += 1;
        }
        const publishedReviews = reviews.filter(
            (r: any) => !r.moderationStatus || r.moderationStatus === "PUBLISHED"
        );

        const pp = (provider.providerProfile || {}) as Record<string, any>;
        const completedCount =
            completedBookingsCount > 0
                ? completedBookingsCount
                : typeof pp.completedJobsCount === "number"
                ? pp.completedJobsCount
                : 0;

        const reviewCount = reviews.length;
        const avgFromReviews =
            reviewCount > 0
                ? Number(
                      (
                          reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
                          reviewCount
                      ).toFixed(2)
                  )
                : typeof pp.averageRating === "number" && completedCount > 0
                ? Number(pp.averageRating.toFixed(2))
                : 0;

        const customerCoords = resolveKnownCoordinates({
            latitude: locationCtx?.latitude,
            longitude: locationCtx?.longitude,
            pinCode: locationCtx?.pinCode,
            city: locationCtx?.city,
            locationLabel: locationCtx?.location,
        });
        const providerCoords = resolveKnownCoordinates({
            latitude: (provider.location as any)?.latitude,
            longitude: (provider.location as any)?.longitude,
            pinCode: provider.location?.pinCode,
            city: provider.location?.city,
            district: provider.location?.district,
            area: pp.serviceArea,
        });

        const distanceKm =
            customerCoords && providerCoords
                ? haversineDistanceKm(
                      customerCoords.lat,
                      customerCoords.lng,
                      providerCoords.lat,
                      providerCoords.lng
                  )
                : null;

        const areaParts = [
            provider.location?.city,
            provider.location?.district,
        ].filter(Boolean);
        const isAvailable =
            pp.isAvailable !== false && pp.availability !== "unavailable";

        return {
            id: provider.id as string,
            fullName: resolveProviderDisplayName(provider),
            organizationName: pp.organizationName || undefined,
            profilePhoto: provider.profilePhoto?.secureUrl || "",
            travelRadiusKm:
                typeof pp.travelRadiusKm === "number" ? pp.travelRadiusKm : undefined,
            mainCategory: pp.mainCategory || "",
            additionalCategories: Array.isArray(pp.additionalCategories)
                ? pp.additionalCategories
                : [],
            skills: Array.isArray(pp.skills) ? pp.skills : [],
            yearsExperience:
                typeof pp.yearsExperience === "number" ? pp.yearsExperience : 0,
            averageRating: avgFromReviews,
            reviewCount,
            ratingDistribution,
            completedJobsCount: completedCount,
            expectedCharges:
                typeof pp.expectedCharges === "number" ? pp.expectedCharges : 0,
            serviceArea: pp.serviceArea || areaParts.join(", ") || "",
            availability: isAvailable ? pp.availability || "available" : "unavailable",
            isAvailable,
            workingStart: pp.workingStart || "",
            workingEnd: pp.workingEnd || "",
            kycVerified: pp.kycStatus === "verified",
            distanceKm,
            bio: pp.bio || "",
            joinedAt: provider.createdAt
                ? new Date(provider.createdAt).toISOString()
                : "",
            location: {
                city: provider.location?.city || "",
                district: provider.location?.district || "",
                state: provider.location?.state || "",
                pinCode: provider.location?.pinCode || "",
            },
            reviews: publishedReviews.map((r) => ({
                id: String(r._id),
                reviewId: r.reviewId,
                bookingId: r.bookingId,
                customerName: r.customerName,
                serviceName: r.serviceName,
                rating: r.rating,
                comment: (r as any).filteredComment ?? r.comment ?? "",
                verifiedBooking: Boolean(r.verifiedBooking),
                providerReply: r.providerReply || undefined,
                date: r.createdAt ? new Date(r.createdAt).toISOString() : "",
            })),
        };
    }

    async checkProviderServiceability(
        providerId: string,
        location: { latitude?: number; longitude?: number }
    ): Promise<{
        serviceable: boolean;
        distanceKm?: number;
        travelRadiusKm?: number;
        code?: string;
        message?: string;
    }> {
        if (!Types.ObjectId.isValid(providerId)) {
            throw new ApiError(400, "INVALID_PROVIDER_ID", "Selected provider ID is invalid.");
        }
        const provider = await UserModel.findOne({
            _id: providerId,
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: { $in: ["approved", null] },
            "providerProfile.kycStatus": "verified",
        })
            .select("location.latitude location.longitude providerProfile.coordinates providerProfile.workingLocation providerProfile.travelRadiusKm")
            .lean();

        if (!provider) {
            throw new ApiError(
                404,
                "PREFERRED_PROVIDER_NOT_FOUND",
                "The requested provider is not active or KYC-verified."
            );
        }

        try {
            const result = validateProviderServiceArea(provider as any, location);
            return {
                serviceable: true,
                distanceKm: result.distanceKm,
                travelRadiusKm: result.travelRadiusKm,
            };
        } catch (err: any) {
            if (
                err instanceof ApiError &&
                (err.code === "SERVICE_AREA_NOT_COVERED" ||
                    err.code === "PROVIDER_LOCATION_NOT_CONFIGURED" ||
                    err.code === "PROVIDER_RADIUS_NOT_CONFIGURED")
            ) {
                return {
                    serviceable: false,
                    code: err.code,
                    message: err.message,
                };
            }
            throw err;
        }
    }

    /**
     * Create a new on-demand service request, linked REQUESTED booking, media attachments & matching workflow
     */
    async createServiceRequest(
        userId: string,
        data: any,
        files: Express.Multer.File[] = []
    ) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
        }

        const urgency = data.urgency || "TODAY";
        validateFuturePreferredSchedule(
            String(data.preferredDate || ""),
            String(data.preferredTime || ""),
            urgency
        );

        const resolvedCatalogue = await categoryService.validateActiveServiceSelection(
            String(data.category || ""),
            data.serviceName ? String(data.serviceName) : undefined,
            data.subcategory ? String(data.subcategory) : undefined
        );

        // Validate & upload optional photo/video attachments
        const mediaAttachments: Array<{
            publicId: string;
            secureUrl: string;
            resourceType: string;
            format?: string;
            originalName?: string;
        }> = [];
        for (const file of files) {
            if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
                throw new ApiError(
                    400,
                    "CORRUPT_OR_SPOOFED_FILE",
                    `File "${file.originalname}" does not match a valid image or video signature.`
                );
            }
            const uploaded = await uploadAndPersistMedia({
                file: file.buffer ? file : file.path,
                folder: CLOUDINARY_FOLDERS.REQUESTS,
                usage: "service_request_media",
                originalName: file.originalname,
                isPublic: true,
                deliveryType: "upload",
                relatedEntityId: userId,
                relatedEntityType: "ServiceOffer",
                uploadedBy: userId,
            });
            mediaAttachments.push({
                publicId: uploaded.publicId,
                secureUrl: uploaded.secureUrl,
                resourceType: uploaded.resourceType || "image",
                format: uploaded.format,
                originalName: file.originalname,
            });
            if (file.path) {
                await cleanupTempFile(file.path);
            }
        }

        const offerId = `REQ-${Math.floor(100 + Math.random() * 900)}-${Date.now().toString().slice(-3)}`;
        const bookingId = `BK-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

        const prefs = await getPlatformPreferences().catch(() => null);
        const primaryRadiusKm = prefs?.matching?.primaryRadiusKm ?? 5;
        const secondaryRadiusKm = prefs?.matching?.secondaryRadiusKm ?? 15;
        const providerTimeoutSec = prefs?.matching?.providerTimeoutSeconds ?? 180;
        const commissionRate =
            prefs?.commission?.standardCommissionPercent ?? PLATFORM_COMMISSION_PERCENT;

        const timeoutMs =
            urgency === "IMMEDIATE" || urgency === "EMERGENCY"
                ? Math.max(providerTimeoutSec, 900) * 1000
                : 30 * 60 * 1000;
        const expiresAt = new Date(Date.now() + timeoutMs);

        const safeCategory = new RegExp(
            `^${escapeRegex(String(resolvedCatalogue.categoryName || data.category || "").trim())}$`,
            "i"
        );
        const safeCategoryNorm = new RegExp(
            `^${escapeRegex(String(resolvedCatalogue.categoryName || data.category || "").replace(/-/g, " ").trim())}$`,
            "i"
        );
        const safeServiceSkill = data.serviceName
            ? new RegExp(`^${escapeRegex(String(data.serviceName).trim())}$`, "i")
            : null;
        const safeSubSkill = resolvedCatalogue.subcategoryName || data.subcategory
            ? new RegExp(
                  `^${escapeRegex(String(resolvedCatalogue.subcategoryName || data.subcategory).trim())}$`,
                  "i"
              )
            : null;

        // Reuse existing provider eligibility rules: ACTIVE, APPROVED, KYC VERIFIED & available
        const rawCandidates = await UserModel.find({
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: { $in: ["approved", null] },
            "providerProfile.kycStatus": "verified",
            "providerProfile.isAvailable": { $ne: false },
            "providerProfile.availability": { $ne: "unavailable" },
            $or: [
                { "providerProfile.mainCategory": safeCategory },
                { "providerProfile.mainCategory": safeCategoryNorm },
                { "providerProfile.additionalCategories": safeCategory },
                { "providerProfile.additionalCategories": safeCategoryNorm },
                ...(safeServiceSkill ? [{ "providerProfile.skills": safeServiceSkill }] : []),
                ...(safeSubSkill ? [{ "providerProfile.skills": safeSubSkill }] : []),
            ],
        }).limit(50);

        const requestCoords = resolveKnownCoordinates({
            latitude: typeof data.latitude === "number" ? data.latitude : undefined,
            longitude: typeof data.longitude === "number" ? data.longitude : undefined,
            pinCode: data.pinCode,
            city: data.city,
        });

        const targetCity = String(data.city || "").trim().toLowerCase();
        const targetPin = String(data.pinCode || "").trim();
        const preferredProviderId = data.preferredProviderId
            ? String(data.preferredProviderId).trim()
            : undefined;

        const reqStartMins = parseTimeToMinutes(data.preferredTime);
        const reqDurationMins = await resolveOneTimeServiceDurationMinutes({
            serviceName: data.serviceName,
            category: data.category,
        });

        let provider: any = undefined;
        let matchedDist: number | null = null;
        let evaluated: Array<{ cand: any; dist: number | null; withinRadius: boolean; score: number }> = [];

        if (preferredProviderId) {
            if (!Types.ObjectId.isValid(preferredProviderId)) {
                throw new ApiError(400, "INVALID_PROVIDER_ID", "Selected provider ID is invalid.");
            }
            const prefProvider = await UserModel.findOne({
                _id: preferredProviderId,
                role: "provider",
                status: "active",
                accountStatus: { $in: ["active", null] },
                approvalStatus: { $in: ["approved", null] },
                "providerProfile.kycStatus": "verified",
            });
            if (!prefProvider) {
                throw new ApiError(
                    404,
                    "PREFERRED_PROVIDER_NOT_FOUND",
                    "The requested provider is not active or KYC-verified."
                );
            }
            const pp = (prefProvider.providerProfile || {}) as Record<string, any>;
            if (pp.isAvailable === false || pp.availability === "unavailable") {
                throw new ApiError(
                    409,
                    "PREFERRED_PROVIDER_UNAVAILABLE",
                    `${prefProvider.fullName} is currently offline or unavailable for new bookings.`
                );
            }
            if (!isProviderAvailableForSlot(pp, data.preferredDate, data.preferredTime, urgency)) {
                throw new ApiError(
                    409,
                    "PREFERRED_PROVIDER_UNAVAILABLE",
                    `${prefProvider.fullName} is not available at ${data.preferredDate} ${data.preferredTime}. Please choose another time slot or submit without selecting a specific provider.`
                );
            }

            const existingBookingConflict =
                canQueryModel(BookingModel)
                    ? await BookingModel.findOne({
                          providerId: prefProvider._id,
                          scheduledDate: data.preferredDate,
                          scheduledTime: data.preferredTime,
                          status: { $in: ACTIVE_BOOKING_STATUSES },
                      } as any)
                          .select("bookingId")
                          .lean()
                    : null;
            if (existingBookingConflict) {
                throw new ApiError(
                    409,
                    "PREFERRED_PROVIDER_BUSY",
                    `${prefProvider.fullName} already has a conflicting booking at ${data.preferredDate} ${data.preferredTime}.`
                );
            }

            if (reqStartMins !== null && canQueryModel(OngoingEngagementModel)) {
                const activeOngoing = await OngoingEngagementModel.find({
                    providerId: prefProvider._id,
                    status: "ACTIVE",
                })
                    .select("providerId agreedFrequency startDate endDate durationType recurringSchedule")
                    .lean();
                const reqEndMins = reqStartMins + reqDurationMins;
                for (const eng of activeOngoing as any[]) {
                    const occ = getEngagementOccurrenceForDate(eng, data.preferredDate);
                    if (occ && intervalsOverlap(reqStartMins, reqEndMins, occ.startMinutes, occ.endMinutes)) {
                        throw new ApiError(
                            409,
                            "PREFERRED_PROVIDER_BUSY",
                            `${prefProvider.fullName} has an ongoing schedule commitment at ${data.preferredDate} ${data.preferredTime}.`
                        );
                    }
                }
            }

            const customerLat =
                typeof data.latitude === "number" ? data.latitude : requestCoords?.lat;
            const customerLng =
                typeof data.longitude === "number" ? data.longitude : requestCoords?.lng;
            const areaCheck = validateProviderServiceArea(prefProvider, {
                latitude: customerLat,
                longitude: customerLng,
            });
            matchedDist = areaCheck.distanceKm;

            provider = prefProvider;
            evaluated = [{ cand: prefProvider, dist: matchedDist, withinRadius: true, score: 100 }];
        } else {
            const baseScheduleFiltered = rawCandidates.filter((cand) =>
                isProviderAvailableForSlot(
                    cand.providerProfile,
                    data.preferredDate,
                    data.preferredTime,
                    urgency
                )
            );

            let ongoingBusyProviderIds = new Set<string>();
            if (
                baseScheduleFiltered.length > 0 &&
                reqStartMins !== null &&
                canQueryModel(OngoingEngagementModel)
            ) {
                const activeOngoing = await OngoingEngagementModel.find({
                    providerId: { $in: baseScheduleFiltered.map((c) => c._id) },
                    status: "ACTIVE",
                })
                    .select("providerId agreedFrequency startDate endDate durationType recurringSchedule")
                    .lean();
                const reqEndMins = reqStartMins + reqDurationMins;
                for (const eng of activeOngoing as any[]) {
                    const occ = getEngagementOccurrenceForDate(eng, data.preferredDate);
                    if (occ && intervalsOverlap(reqStartMins, reqEndMins, occ.startMinutes, occ.endMinutes)) {
                        ongoingBusyProviderIds.add(String(eng.providerId));
                    }
                }
            }

            const scheduleFilteredCandidates = baseScheduleFiltered.filter(
                (cand) => !ongoingBusyProviderIds.has(String(cand._id))
            );

            evaluated = scheduleFilteredCandidates
                .map((cand) => {
                    const pp = (cand.providerProfile || {}) as Record<string, any>;
                    const provCoords = resolveKnownCoordinates({
                        latitude: (cand.location as any)?.latitude,
                        longitude: (cand.location as any)?.longitude,
                        pinCode: cand.location?.pinCode,
                        city: cand.location?.city,
                        district: cand.location?.district,
                        area: pp.serviceArea,
                    });
                    const dist =
                        requestCoords && provCoords
                            ? haversineDistanceKm(
                                  requestCoords.lat,
                                  requestCoords.lng,
                                  provCoords.lat,
                                  provCoords.lng
                              )
                            : null;

                    const exactPinMatch = Boolean(targetPin && cand.location?.pinCode === targetPin);
                    const cityMatch = Boolean(
                        targetCity &&
                            (cand.location?.city?.toLowerCase() === targetCity ||
                                String(pp.serviceArea || "").toLowerCase().includes(targetCity))
                    );
                    const withinRadius =
                        dist !== null ? dist <= secondaryRadiusKm : exactPinMatch || cityMatch || !requestCoords;

                    let score = 0;
                    if (exactPinMatch) score += 10;
                    if (cityMatch) score += 6;
                    if (dist !== null) {
                        if (dist <= primaryRadiusKm) score += 8;
                        else if (dist <= secondaryRadiusKm) score += 4;
                    }
                    if (typeof pp.averageRating === "number") score += pp.averageRating;

                    return { cand, dist, withinRadius, score };
                })
                .filter((item) => item.withinRadius)
                .sort((a, b) => b.score - a.score);

            const topMatch = evaluated[0];
            provider = topMatch?.cand;
            matchedDist = topMatch?.dist ?? null;
        }

        let radiusTierKm = secondaryRadiusKm;
        if (matchedDist !== null && matchedDist <= primaryRadiusKm) {
            radiusTierKm = primaryRadiusKm;
        }

        const offerStatus = provider ? "PENDING" : "NO_MATCH";
        const noMatchReason = provider
            ? undefined
            : `No verified, available ${data.category} providers found within ${secondaryRadiusKm} km of ${
                  data.city || `PIN ${data.pinCode}`
              }.`;

        const formattedAddress =
            (typeof data.formattedAddress === "string" && data.formattedAddress.trim()) ||
            [data.address, data.city, data.pinCode].filter(Boolean).join(", ");
        const hasValidCoords =
            typeof data.latitude === "number" &&
            typeof data.longitude === "number" &&
            Number.isFinite(data.latitude) &&
            Number.isFinite(data.longitude) &&
            !(data.latitude === 0 && data.longitude === 0);
        const locationCoords = hasValidCoords
            ? {
                  type: "Point" as const,
                  coordinates: [data.longitude as number, data.latitude as number],
              }
            : undefined;

        const parsedBudget =
            typeof data.budget === "number" && Number.isFinite(data.budget)
                ? data.budget
                : undefined;

        const catalogCategory = await categoryService
            .getCategoryBySlugOrId(String(data.category || ""))
            .catch(() => null);
        const bookingAmount =
            parsedBudget ??
            (typeof provider?.providerProfile?.expectedCharges === "number" &&
            provider.providerProfile.expectedCharges > 0
                ? provider.providerProfile.expectedCharges
                : catalogCategory?.startingPrice ?? 350);

        const commission = Math.round((bookingAmount * commissionRate) / 100);
        const providerNet = bookingAmount - commission;

        const resolvedServiceDurationMinutes = await resolveOneTimeServiceDurationMinutes({
            serviceName: resolvedCatalogue.serviceName || data.serviceName,
            category: resolvedCatalogue.categoryName || data.category,
        });

        const booking = await BookingModel.create({
            bookingId,
            offerId,
            providerId: provider?._id,
            customerId: user._id,
            customerName: user.fullName,
            customerPhone: user.mobile,
            serviceName: data.serviceName,
            category: data.category,
            address: formattedAddress,
            scheduledDate: data.preferredDate,
            scheduledTime: data.preferredTime,
            durationMinutes: resolvedServiceDurationMinutes,
            amount: bookingAmount,
            commission,
            providerNet,
            paymentMethod: "CASH",
            paymentStatus: "PENDING",
            status: "REQUESTED",
            timeline: [
                {
                    status: "REQUESTED",
                    timestamp: new Date(),
                    note: provider
                        ? `Request submitted and dispatched to ${provider.fullName} (within ${radiusTierKm} km radius).`
                        : `Request recorded in REQUESTED state; matching status: NO_MATCH.`,
                },
            ],
        });

        const offer = await ServiceOfferModel.create({
            offerId,
            bookingId: booking.bookingId,
            customerId: user._id,
            customerName: user.fullName,
            customerPhone: user.mobile,
            providerId: provider?._id,
            preferredProviderId:
                preferredProviderId && Types.ObjectId.isValid(preferredProviderId)
                    ? preferredProviderId
                    : undefined,
            serviceId: resolvedCatalogue.serviceId,
            serviceName: resolvedCatalogue.serviceName || data.serviceName,
            categoryId: resolvedCatalogue.categoryId,
            category: resolvedCatalogue.categoryName || data.category,
            subcategoryId: resolvedCatalogue.subcategoryId,
            subcategory: resolvedCatalogue.subcategoryName || data.subcategory,
            description: data.description,
            address: formattedAddress,
            formattedAddress,
            placeId: typeof data.placeId === "string" && data.placeId.trim() ? data.placeId.trim() : undefined,
            city: data.city,
            pinCode: data.pinCode,
            latitude: hasValidCoords ? data.latitude : undefined,
            longitude: hasValidCoords ? data.longitude : undefined,
            locationCoords,
            distanceKm: typeof matchedDist === "number" ? matchedDist : undefined,
            urgency,
            requestedDate: data.preferredDate,
            preferredTime: data.preferredTime,
            durationMinutes: resolvedServiceDurationMinutes,
            budget: parsedBudget,
            mediaAttachments,
            questionResponses: Array.isArray(data.questionResponses)
                ? data.questionResponses
                : [],
            matchingMeta: {
                candidatesEvaluated: evaluated.length,
                radiusTierKm,
                providerAssignedName: provider?.fullName,
                noMatchReason,
            },
            expiresAt,
            status: offerStatus,
        });

        await createCustomerNotification(
            user._id,
            "MATCH",
            provider
                ? `Service Request Confirmed: ${offerId}`
                : `No Providers Available Yet: ${offerId}`,
            provider
                ? `Booking ${booking.bookingId} created in REQUESTED status and dispatched to verified ${data.category} professionals.`
                : noMatchReason || `No verified ${data.category} provider matched nearby.`,
            "/customer/requests",
            {
                emailEventType: "SERVICE_REQUEST_SUBMITTED",
                idempotencyKey: `req-submit-${offerId}`,
            }
        );

        if (provider) {
            emitProviderScheduleUpdated(String(provider._id), {
                reason: "BOOKING_ASSIGNED",
                offerId,
                bookingId: booking.bookingId,
                scheduledDate: booking.scheduledDate,
                updatedAt: new Date().toISOString(),
            });
            await ProviderNotificationModel.create({
                recipientId: provider._id,
                type: "OFFER",
                title: `New Service Offer: ${offerId}`,
                message: `${data.serviceName} requested by ${user.fullName} in ${data.city || "your area"}.`,
                link: "/provider/requests",
                read: false,
            }).catch(() => {});
        }

        const populatedOffer = provider
            ? {
                  ...offer.toObject?.(),
                  _id: offer._id,
                  providerId: provider,
              }
            : offer;

        return formatServiceOfferDto(populatedOffer, booking.status);
    }

    /**
     * Get authenticated Customer's service requests with live linked booking status
     */
    async getServiceRequests(userId: string) {
        const offers = await ServiceOfferModel.find({ customerId: userId })
            .populate("providerId", "fullName mobile providerProfile.averageRating")
            .sort({ createdAt: -1 });

        const bookingIds = offers
            .map((o: any) => o.bookingId)
            .filter((b): b is string => Boolean(b));

        let bookingStatusMap = new Map<string, string>();
        if (bookingIds.length > 0) {
            const linkedBookings = await BookingModel.find({
                customerId: userId,
                bookingId: { $in: bookingIds },
            })
                .select("bookingId status")
                .lean();
            bookingStatusMap = new Map(
                linkedBookings.map((b) => [b.bookingId, b.status])
            );
        }

        return offers.map((offer: any) =>
            formatServiceOfferDto(
                offer,
                offer.bookingId ? bookingStatusMap.get(offer.bookingId) : undefined
            )
        );
    }

    /**
     * Cancel an eligible service request and its corresponding pre-started booking
     */
    async cancelServiceRequest(userId: string, offerId: string, reason?: string) {
        const offer: any = await ServiceOfferModel.findOne({
            offerId,
            customerId: userId,
        }).populate("providerId", "fullName mobile providerProfile.averageRating");

        if (!offer) {
            throw new ApiError(404, "REQUEST_NOT_FOUND", "Service request not found.");
        }

        const linkedBooking = offer.bookingId
            ? await BookingModel.findOne({ bookingId: offer.bookingId, customerId: userId })
            : await BookingModel.findOne({ offerId: offer.offerId, customerId: userId });

        if (!isRequestCancellable(offer.status, linkedBooking?.status)) {
            throw new ApiError(
                400,
                "CANNOT_CANCEL",
                "This request can no longer be cancelled because it is already closed or work has begun."
            );
        }

        offer.status = "CANCELLED";
        await offer.save();

        if (
            linkedBooking &&
            !["SERVICE_STARTED", ...COMPLETED_BOOKING_STATUSES, "CANCELLED"].includes(
                linkedBooking.status
            )
        ) {
            linkedBooking.status = "CANCELLED";
            linkedBooking.timeline.push({
                status: "CANCELLED",
                timestamp: new Date(),
                note: reason?.trim()
                    ? `Cancelled by customer: ${reason.trim()}`
                    : "Service request cancelled by customer.",
            });
            await linkedBooking.save();
        }

        await createCustomerNotification(
            userId,
            "BOOKING",
            `Service Request Cancelled: ${offer.offerId}`,
            `Your request for ${offer.serviceName} has been cancelled.`,
            "/customer/requests"
        );

        const assignedProviderId =
            offer.providerId && typeof offer.providerId === "object"
                ? offer.providerId._id
                : offer.providerId;
        if (assignedProviderId) {
            emitProviderScheduleUpdated(String(assignedProviderId), {
                reason: "BOOKING_CANCELLED",
                offerId: offer.offerId,
                scheduledDate: offer.requestedDate,
                updatedAt: new Date().toISOString(),
            });
            await ProviderNotificationModel.create({
                recipientId: assignedProviderId,
                type: "BOOKING",
                title: `Offer Withdrawn: ${offer.offerId}`,
                message: `The customer cancelled service request ${offer.offerId} (${offer.serviceName}).`,
                link: "/provider/requests",
                read: false,
            }).catch(() => {});
        }

        return formatServiceOfferDto(offer, linkedBooking?.status || "CANCELLED");
    }

    /**
     * Get authenticated Customer's bookings with status and date filters
     */
    async getBookings(
        userId: string,
        filterOrOptions?:
            | string
            | {
                  filter?: string;
                  status?: string;
                  date?: string;
                  dateFrom?: string;
                  dateTo?: string;
              }
    ) {
        const opts =
            typeof filterOrOptions === "string"
                ? { filter: filterOrOptions }
                : filterOrOptions || {};

        const query: Record<string, any> = { customerId: userId };

        if (opts.status && opts.status !== "ALL") {
            if ((BOOKING_STATUSES as readonly string[]).includes(opts.status)) {
                query.status = opts.status;
            }
        } else if (opts.filter && opts.filter !== "ALL") {
            if (opts.filter === "UPCOMING") {
                query.status = { $in: ["REQUESTED", "PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"] };
            } else if (opts.filter === "IN_PROGRESS") {
                query.status = { $in: ["PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"] };
            } else if (opts.filter === "COMPLETED") {
                query.status = { $in: COMPLETED_BOOKING_STATUSES };
            } else if (opts.filter === "CANCELLED") {
                query.status = "CANCELLED";
            } else if ((BOOKING_STATUSES as readonly string[]).includes(opts.filter)) {
                query.status = opts.filter;
            }
        }

        if (opts.date && /^\d{4}-\d{2}-\d{2}$/.test(opts.date.trim())) {
            query.scheduledDate = opts.date.trim();
        } else if (opts.dateFrom || opts.dateTo) {
            const range: Record<string, string> = {};
            if (opts.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(opts.dateFrom.trim())) {
                range.$gte = opts.dateFrom.trim();
            }
            if (opts.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(opts.dateTo.trim())) {
                range.$lte = opts.dateTo.trim();
            }
            if (Object.keys(range).length > 0) {
                query.scheduledDate = range;
            }
        }

        const [bookings, reviews] = await Promise.all([
            BookingModel.find(query)
                .select("+startJobOtp.encryptedOtp")
                .populate("providerId", PROVIDER_BOOKING_POPULATE)
                .sort({ createdAt: -1 }),
            CustomerReviewModel.find({
                $or: [
                    { reviewerId: userId, reviewerRole: "customer" },
                    { customerId: userId, reviewerRole: { $exists: false } },
                ],
            })
                .select("bookingId")
                .lean(),
        ]);

        const reviewedSet = new Set(reviews.map((r) => r.bookingId));
        return bookings.map((b) => formatBookingDto(b, reviewedSet, undefined, userId));
    }

    /**
     * Get single booking detail owned by authenticated Customer
     */
    async getBookingById(userId: string, bookingId: string) {
        const booking = await BookingModel.findOne({ bookingId, customerId: userId })
            .select("+startJobOtp.encryptedOtp")
            .populate("providerId", PROVIDER_BOOKING_POPULATE);
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        const [reviewDoc, linkedOffer] = await Promise.all([
            CustomerReviewModel.findOne({ bookingId, customerId: userId }).select("_id").lean(),
            booking.offerId
                ? ServiceOfferModel.findOne({ offerId: booking.offerId })
                      .select("subcategory description")
                      .lean()
                : Promise.resolve(null),
        ]);

        const reviewedSet = reviewDoc ? new Set([booking.bookingId]) : undefined;
        return formatBookingDto(booking, reviewedSet, {
            subcategory: linkedOffer?.subcategory || undefined,
            description: linkedOffer?.description || undefined,
        }, userId);
    }

    /**
     * Confirm booking completion from customer
     */
    async confirmBookingCompletion(userId: string, bookingId: string) {
        const booking = await BookingModel.findOne({ bookingId, customerId: userId }).populate(
            "providerId",
            PROVIDER_BOOKING_POPULATE
        );
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        if (booking.status !== "SERVICE_COMPLETED") {
            throw new ApiError(
                400,
                "INVALID_BOOKING_STATE",
                "Only bookings marked as completed by the provider can be confirmed."
            );
        }

        const now = new Date();
        booking.status = "CUSTOMER_CONFIRMED";
        booking.confirmedAt = now;
        booking.timeline.push({
            status: "CUSTOMER_CONFIRMED",
            timestamp: now,
            note: "Customer confirmed satisfactory service completion.",
        });

        await booking.save();

        await createCustomerNotification(
            userId,
            "BOOKING",
            `Service Confirmed: ${booking.bookingId}`,
            `You confirmed completion for ${booking.serviceName}. You can now rate your experience.`,
            "/customer/bookings"
        );

        const assignedProviderId =
            booking.providerId && typeof booking.providerId === "object"
                ? (booking.providerId as any)._id
                : booking.providerId;
        if (assignedProviderId) {
            await ProviderNotificationModel.create({
                recipientId: assignedProviderId,
                type: "BOOKING",
                title: `Customer Confirmed: ${booking.bookingId}`,
                message: `${booking.customerName} confirmed completion for ${booking.serviceName}.`,
                link: "/provider/bookings",
                read: false,
            }).catch(() => {});
        }

        return formatBookingDto(booking);
    }

    /**
     * Cancel booking (SRS rule: after PROVIDER_ARRIVED, cancellation must be handled by Admin)
     */
    async cancelBooking(userId: string, bookingId: string, reason?: string) {
        const trimmedReason = typeof reason === "string" ? reason.trim() : "";
        if (trimmedReason.length < 5) {
            throw new ApiError(
                400,
                "VALIDATION_ERROR",
                "Please provide a cancellation reason (at least 5 characters)."
            );
        }

        const booking = await BookingModel.findOne({ bookingId, customerId: userId }).populate(
            "providerId",
            PROVIDER_BOOKING_POPULATE
        );
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        if (ADMIN_CANCELLATION_REQUIRED_BOOKING_STATUSES.includes(booking.status)) {
            throw new ApiError(
                400,
                "ADMIN_CANCELLATION_REQUIRED",
                "After PROVIDER_ARRIVED, cancellation must be handled by Admin. Please contact NEXORA Support."
            );
        }

        if (
            [...COMPLETED_BOOKING_STATUSES, "CANCELLED"].includes(booking.status) ||
            !CUSTOMER_CANCELLABLE_BOOKING_STATUSES.includes(booking.status)
        ) {
            throw new ApiError(
                400,
                "CANNOT_CANCEL",
                "Completed or already cancelled bookings cannot be cancelled."
            );
        }

        const now = new Date();
        booking.status = "CANCELLED";
        booking.cancellation = {
            reason: trimmedReason,
            cancelledBy: "customer",
            cancelledAt: now,
        };
        booking.timeline.push({
            status: "CANCELLED",
            timestamp: now,
            note: trimmedReason,
        });

        await booking.save();

        if (booking.offerId) {
            await ServiceOfferModel.updateOne(
                {
                    offerId: booking.offerId,
                    customerId: userId,
                    status: { $in: ["PENDING", "MATCHING", "NO_MATCH", "ACCEPTED"] },
                },
                { $set: { status: "CANCELLED" } }
            ).catch(() => {});
        }

        await createCustomerNotification(
            userId,
            "BOOKING",
            `Booking Cancelled: ${booking.bookingId}`,
            `Your booking for ${booking.serviceName} has been cancelled.`,
            `/customer/bookings/${booking.bookingId}`,
            {
                emailEventType: "BOOKING_CANCELLED",
                idempotencyKey: `booking-cancel-${booking.bookingId}`,
            }
        );

        const assignedProviderId =
            booking.providerId && typeof booking.providerId === "object"
                ? (booking.providerId as any)._id
                : booking.providerId;
        if (assignedProviderId) {
            emitProviderScheduleUpdated(String(assignedProviderId), {
                reason: "BOOKING_CANCELLED",
                bookingId: booking.bookingId,
                scheduledDate: booking.scheduledDate,
                updatedAt: new Date().toISOString(),
            });
            await ProviderNotificationModel.create({
                recipientId: assignedProviderId,
                type: "BOOKING",
                title: `Booking Cancelled: ${booking.bookingId}`,
                message: `${booking.customerName} cancelled ${booking.serviceName} (${trimmedReason}).`,
                link: "/provider/bookings",
                read: false,
            }).catch(() => {});
        }

        return formatBookingDto(booking);
    }

    /**
     * Create Manpower Requirement
     */
    async createManpowerRequirement(userId: string, data: any) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
        }

        const requirementId = `MAN-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-3)}`;

        const reqDoc = await ManpowerRequirementModel.create({
            requirementId,
            customerId: user._id,
            customerName: user.fullName,
            customerPhone: user.mobile,
            workType: data.workType,
            numWorkers: data.numWorkers,
            description: data.description,
            address: data.address,
            city: data.city || user.location?.city || "",
            pinCode: data.pinCode,
            requiredDate: data.requiredDate,
            durationDays: data.durationDays || 1,
            budgetEstimated: data.budgetEstimated || 1500,
            status: "SUBMITTED",
        });

        await createCustomerNotification(
            user._id,
            "MANPOWER",
            `Manpower Request Submitted: ${requirementId}`,
            `Your request for ${data.numWorkers} workers (${data.workType}) has been logged for review.`,
            "/customer/manpower",
            {
                emailEventType: "MANPOWER_STATUS_UPDATED",
                idempotencyKey: `manpower-submit-${requirementId}`,
            }
        );

        return {
            id: String(reqDoc._id),
            requirementId: reqDoc.requirementId,
            workType: reqDoc.workType,
            numWorkers: reqDoc.numWorkers,
            description: reqDoc.description,
            address: reqDoc.address,
            city: reqDoc.city || "",
            pinCode: reqDoc.pinCode || "",
            requiredDate: reqDoc.requiredDate,
            durationDays: reqDoc.durationDays,
            budgetEstimated: reqDoc.budgetEstimated,
            status: reqDoc.status,
            adminRemarks: reqDoc.adminRemarks || undefined,
            assignedSupervisor: reqDoc.assignedSupervisor || undefined,
            createdAt: reqDoc.createdAt ? new Date(reqDoc.createdAt).toISOString() : "",
        };
    }

    /**
     * Get Manpower Requirements for authenticated Customer
     */
    async getManpowerRequirements(userId: string) {
        const docs = await ManpowerRequirementModel.find({ customerId: userId }).sort({ createdAt: -1 });
        return docs.map((d) => ({
            id: String(d._id),
            requirementId: d.requirementId,
            workType: d.workType,
            numWorkers: d.numWorkers,
            description: d.description,
            address: d.address,
            city: d.city || "",
            pinCode: d.pinCode || "",
            requiredDate: d.requiredDate,
            durationDays: d.durationDays,
            budgetEstimated: d.budgetEstimated,
            status: d.status,
            adminRemarks: d.adminRemarks || undefined,
            assignedSupervisor: d.assignedSupervisor || undefined,
            createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : "",
        }));
    }

    /**
     * Get Payment History derived from customer's actual bookings
     */
    async getPayments(userId: string) {
        const bookings = await BookingModel.find({ customerId: userId })
            .populate("providerId", "fullName")
            .sort({ createdAt: -1 });

        return bookings.map((b) => {
            const prov = b.providerId && typeof b.providerId === "object" && "fullName" in b.providerId
                ? (b.providerId as any)
                : null;
            const normalizedStatus =
                b.paymentStatus === "PAID"
                    ? "COMPLETED"
                    : b.paymentStatus === "REFUNDED"
                    ? "REFUNDED"
                    : "PENDING";

            return {
                id: `PAY-${b.bookingId}`,
                bookingId: b.bookingId,
                serviceName: b.serviceName,
                providerName: prov?.fullName || "",
                amount: b.amount,
                method: b.paymentMethod === "ONLINE" ? "UPI" : "CASH",
                status: normalizedStatus,
                date: b.scheduledDate,
                paidAt: b.updatedAt ? new Date(b.updatedAt).toISOString() : "",
                transactionRef: b.paymentStatus === "PAID" ? `${b.paymentMethod}-${b.bookingId}` : "",
            };
        });
    }

    /**
     * Submit Review for an eligible confirmed booking (independent of payment status)
     */
    async createReview(
        userId: string,
        data: { bookingId: string; rating: number; comment?: string }
    ) {
        return reviewService.submitReview(userId, "customer", data);
    }

    /**
     * Get Reviews authored by authenticated Customer
     */
    async getReviews(userId: string) {
        return reviewService.getSubmittedReviews(userId);
    }

    /**
     * List Customer/Provider's booking-linked chat conversations (enabled only after PROVIDER_ACCEPTED)
     */
    async getConversations(userId: string) {
        const [bookings, messages, prefs] = await Promise.all([
            BookingModel.find({
                $or: [{ customerId: userId }, { providerId: userId }],
            })
                .populate("providerId", "fullName mobile profilePhoto providerProfile.mainCategory")
                .populate("customerId", "fullName mobile profilePhoto")
                .sort({ updatedAt: -1 }),
            CustomerMessageModel.find({
                $or: [{ senderId: userId }, { recipientId: userId }],
            }).sort({ createdAt: -1 }),
            getPlatformPreferences().catch(() => null),
        ]);

        const readOnlyHours =
            prefs?.chat?.readOnlyHoursAfterClosure ??
            DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE;

        const msgByConv = new Map<
            string,
            { lastMessage: string; lastMessageAt: string; unreadCount: number }
        >();
        for (const m of messages) {
            const existing = msgByConv.get(m.conversationId);
            if (!existing) {
                msgByConv.set(m.conversationId, {
                    lastMessage: m.text,
                    lastMessageAt: m.createdAt ? new Date(m.createdAt).toISOString() : "",
                    unreadCount: !m.read && String(m.recipientId) === String(userId) ? 1 : 0,
                });
            } else if (!m.read && String(m.recipientId) === String(userId)) {
                existing.unreadCount += 1;
            }
        }

        const results: any[] = [];
        for (const b of bookings) {
            const access = evaluateBookingChatAccess(b, userId, readOnlyHours);
            if (!access.isParticipant || !access.chatEnabled) {
                continue;
            }

            const prov =
                b.providerId && typeof b.providerId === "object" && "fullName" in b.providerId
                    ? (b.providerId as any)
                    : null;
            const cust =
                b.customerId && typeof b.customerId === "object" && "fullName" in b.customerId
                    ? (b.customerId as any)
                    : null;
            const pp = (prov?.providerProfile || {}) as Record<string, any>;
            const conversationId = `CONV-${b.bookingId}`;
            const meta = msgByConv.get(conversationId);

            const isCustomerViewer =
                String(cust?._id || b.customerId) === String(userId);
            const peerName = isCustomerViewer
                ? prov?.fullName || "Assigned Provider"
                : cust?.fullName || b.customerName || "Customer";
            const peerPhone = isCustomerViewer
                ? prov?.mobile || ""
                : cust?.mobile || b.customerPhone || "";
            const peerPhoto = isCustomerViewer
                ? prov?.profilePhoto?.secureUrl || ""
                : cust?.profilePhoto?.secureUrl || "";

            results.push({
                conversationId,
                bookingId: b.bookingId,
                serviceName: b.serviceName,
                bookingStatus: b.status,
                providerId: prov ? String(prov._id) : String(b.providerId),
                providerName: peerName,
                providerRole: isCustomerViewer
                    ? pp.mainCategory || b.category || "Service Provider"
                    : "Customer",
                providerPhone: peerPhone,
                providerPhoto: peerPhoto,
                lastMessage: meta?.lastMessage || "",
                lastMessageAt:
                    meta?.lastMessageAt ||
                    (b.updatedAt ? new Date(b.updatedAt).toISOString() : ""),
                unreadCount: meta?.unreadCount || 0,
                isReadOnly: access.isReadOnly,
                canSend: access.canSend,
                readOnlyAt: access.readOnlyAt,
                readOnlyReason: access.readOnlyReason,
            });
        }

        return results;
    }

    /**
     * Mark unread incoming messages in a booking conversation as read
     */
    async markConversationRead(userId: string, conversationId: string) {
        const bookingId = extractBookingIdFromConversation(conversationId);
        if (bookingId) {
            const booking = await BookingModel.findOne({ bookingId }).lean();
            if (!booking) {
                throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking conversation not found.");
            }
            const access = evaluateBookingChatAccess(booking, userId);
            if (!access.isParticipant) {
                throw new ApiError(403, "FORBIDDEN", access.disabledReason || "Access denied.");
            }
        }

        const result = await CustomerMessageModel.updateMany(
            { conversationId, recipientId: userId, read: false },
            { $set: { read: true } }
        );

        if ((result as any)?.modifiedCount > 0) {
            emitChatRead({
                conversationId,
                readerId: String(userId),
                readAt: new Date().toISOString(),
            });
        }

        return { updated: Number((result as any)?.modifiedCount || 0) };
    }

    /**
     * Get Messages for authenticated booking participant (optionally filtered by conversationId)
     */
    async getMessages(userId: string, conversationId?: string) {
        const query: Record<string, any> = {
            $or: [{ senderId: userId }, { recipientId: userId }],
        };
        if (conversationId) {
            const bookingId = extractBookingIdFromConversation(conversationId);
            if (bookingId) {
                const [booking, prefs] = await Promise.all([
                    BookingModel.findOne({ bookingId }).lean(),
                    getPlatformPreferences().catch(() => null),
                ]);
                if (!booking) {
                    throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking conversation not found.");
                }
                const hours =
                    prefs?.chat?.readOnlyHoursAfterClosure ??
                    DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE;
                const access = evaluateBookingChatAccess(booking, userId, hours);
                if (!access.isParticipant) {
                    throw new ApiError(
                        403,
                        "FORBIDDEN",
                        access.disabledReason || "Only booking participants can view this chat."
                    );
                }
                if (!access.chatEnabled) {
                    throw new ApiError(
                        403,
                        "CHAT_NOT_ENABLED",
                        access.disabledReason || "Chat is enabled only after provider acceptance."
                    );
                }
            }

            query.conversationId = conversationId;
            const updateResult = await CustomerMessageModel.updateMany(
                { conversationId, recipientId: userId, read: false },
                { $set: { read: true } }
            );
            if ((updateResult as any)?.modifiedCount > 0) {
                emitChatRead({
                    conversationId,
                    readerId: String(userId),
                    readAt: new Date().toISOString(),
                });
            }
        }

        const msgs = await CustomerMessageModel.find(query)
            .populate("senderId", "fullName")
            .sort({ createdAt: 1 });

        return msgs.map((m) => {
            const sender =
                m.senderId && typeof m.senderId === "object" && "fullName" in m.senderId
                    ? (m.senderId as any)
                    : null;
            return {
                id: String(m._id),
                messageId: m.messageId,
                conversationId: m.conversationId,
                bookingId: m.bookingId || undefined,
                senderId: sender ? String(sender._id) : String(m.senderId),
                senderRole: m.senderRole,
                senderName:
                    sender?.fullName || (m.senderRole === "customer" ? "Customer" : "Provider"),
                recipientId: String(m.recipientId),
                text: m.text,
                sentAt: m.createdAt ? new Date(m.createdAt).toISOString() : "",
                read: m.read,
            };
        });
    }

    /**
     * Send text message between the two booking participants after PROVIDER_ACCEPTED and before read-only expiry
     */
    async sendMessage(
        userId: string,
        data: { conversationId: string; bookingId?: string; recipientId?: string; text: string }
    ) {
        const user = await UserModel.findById(userId);
        if (!user) {
            throw new ApiError(404, "USER_NOT_FOUND", "User account not found.");
        }

        const bookingId = extractBookingIdFromConversation(data.conversationId, data.bookingId);
        if (!bookingId) {
            throw new ApiError(
                400,
                "BOOKING_REQUIRED",
                "Chat messages must be linked to a valid booking."
            );
        }

        const [booking, prefs] = await Promise.all([
            BookingModel.findOne({ bookingId }),
            getPlatformPreferences().catch(() => null),
        ]);
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking conversation not found.");
        }

        const hours =
            prefs?.chat?.readOnlyHoursAfterClosure ??
            DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE;
        const access = evaluateBookingChatAccess(booking, userId, hours);
        if (!access.isParticipant) {
            throw new ApiError(
                403,
                "FORBIDDEN",
                access.disabledReason || "Only booking participants can send messages."
            );
        }
        if (!access.chatEnabled) {
            throw new ApiError(
                403,
                "CHAT_NOT_ENABLED",
                access.disabledReason || "Chat is enabled only after provider acceptance."
            );
        }
        if (access.isReadOnly) {
            throw new ApiError(
                403,
                "CHAT_READ_ONLY",
                access.readOnlyReason || "This conversation is read-only after booking closure."
            );
        }

        const isCustomerSender = String(booking.customerId) === String(user._id);
        const targetRecipientId = isCustomerSender
            ? String(booking.providerId)
            : String(booking.customerId);

        if (!targetRecipientId || !Types.ObjectId.isValid(targetRecipientId)) {
            throw new ApiError(400, "INVALID_RECIPIENT", "A valid booking participant is required.");
        }

        const recipient = await UserModel.findById(targetRecipientId);
        if (!recipient) {
            throw new ApiError(404, "RECIPIENT_NOT_FOUND", "Recipient user not found.");
        }

        const senderRole = isCustomerSender ? ("customer" as const) : ("provider" as const);
        const normalizedConvId = data.conversationId || `CONV-${booking.bookingId}`;
        const messageId = `MSG-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

        const created = await CustomerMessageModel.create({
            messageId,
            conversationId: normalizedConvId,
            bookingId: booking.bookingId,
            senderId: user._id,
            senderRole,
            recipientId: recipient._id,
            text: data.text.trim(),
            read: false,
        });

        const dto = {
            id: String(created._id),
            messageId: created.messageId,
            conversationId: created.conversationId,
            bookingId: created.bookingId || undefined,
            senderId: user.id as string,
            senderRole,
            senderName: user.fullName,
            recipientId: recipient.id as string,
            text: created.text,
            sentAt: created.createdAt
                ? new Date(created.createdAt).toISOString()
                : new Date().toISOString(),
            read: created.read,
        };

        emitChatMessage(dto);

        return dto;
    }

    /**
     * Get Saved Addresses for authenticated Customer
     */
    async getSavedAddresses(userId: string) {
        const docs = await SavedAddressModel.find({ customerId: userId }).sort({
            isDefault: -1,
            createdAt: -1,
        });
        return docs.map((a) => ({
            id: String(a._id),
            addressId: a.addressId,
            label: a.label,
            addressLine: a.addressLine,
            area: a.area,
            city: a.city || "",
            pinCode: a.pinCode,
            state: a.state || "",
            latitude: typeof a.latitude === "number" ? a.latitude : undefined,
            longitude: typeof a.longitude === "number" ? a.longitude : undefined,
            isDefault: Boolean(a.isDefault),
        }));
    }

    /**
     * Save / Add Address
     */
    async saveAddress(userId: string, data: any) {
        const addressId = `ADDR-${Date.now()}`;
        if (data.isDefault) {
            await SavedAddressModel.updateMany({ customerId: userId }, { $set: { isDefault: false } });
        }
        const created = await SavedAddressModel.create({
            addressId,
            customerId: userId,
            label: data.label,
            addressLine: data.addressLine,
            area: data.area,
            city: data.city,
            pinCode: data.pinCode,
            state: data.state,
            latitude: typeof data.latitude === "number" ? data.latitude : undefined,
            longitude: typeof data.longitude === "number" ? data.longitude : undefined,
            isDefault: Boolean(data.isDefault),
        });
        return {
            id: String(created._id),
            addressId: created.addressId,
            label: created.label,
            addressLine: created.addressLine,
            area: created.area,
            city: created.city || "",
            pinCode: created.pinCode,
            state: created.state || "",
            latitude: typeof created.latitude === "number" ? created.latitude : undefined,
            longitude: typeof created.longitude === "number" ? created.longitude : undefined,
            isDefault: Boolean(created.isDefault),
        };
    }

    /**
     * Set default saved address in MongoDB
     */
    async setDefaultAddress(userId: string, addressId: string) {
        const filter = Types.ObjectId.isValid(addressId)
            ? { customerId: userId, $or: [{ addressId }, { _id: addressId }] }
            : { customerId: userId, addressId };
        const existing = await SavedAddressModel.findOne(filter);
        if (!existing) {
            throw new ApiError(404, "ADDRESS_NOT_FOUND", "Saved address not found.");
        }

        await SavedAddressModel.updateMany({ customerId: userId }, { $set: { isDefault: false } });
        existing.isDefault = true;
        await existing.save();
        return this.getSavedAddresses(userId);
    }

    /**
     * Delete Address
     */
    async deleteAddress(userId: string, addressId: string) {
        const filter = Types.ObjectId.isValid(addressId)
            ? { customerId: userId, $or: [{ addressId }, { _id: addressId }] }
            : { customerId: userId, addressId };
        const res = await SavedAddressModel.deleteOne(filter);
        if (res.deletedCount === 0) {
            throw new ApiError(404, "ADDRESS_NOT_FOUND", "Saved address not found.");
        }
        return res;
    }

    /**
     * Get authenticated Customer's in-app notifications (supports paginated & filtered queries)
     */
    async getNotifications(
        userId: string,
        options?: {
            paginated?: boolean;
            page?: number;
            limit?: number;
            type?: string;
            unreadOnly?: boolean;
        }
    ) {
        const formatDoc = (n: any) => ({
            id: String(n._id),
            type: n.type,
            title: n.title,
            message: n.message,
            link: n.link || "/customer/overview",
            read: Boolean(n.read),
            emailEventType: n.emailEventType || undefined,
            emailStatus: n.emailStatus || undefined,
            createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : "",
        });

        if (!options?.paginated && options?.page === undefined && options?.limit === undefined) {
            const docs = await CustomerNotificationModel.find({ customerId: userId })
                .sort({ createdAt: -1 })
                .limit(50);
            return docs.map(formatDoc);
        }

        const page = Math.max(1, Math.floor(options?.page || 1));
        const limit = Math.min(50, Math.max(1, Math.floor(options?.limit || 15)));
        const query: Record<string, any> = { customerId: userId };

        if (
            options?.type &&
            options.type !== "ALL" &&
            ["BOOKING", "MATCH", "PAYMENT", "SYSTEM", "MANPOWER"].includes(options.type)
        ) {
            query.type = options.type;
        }
        if (options?.unreadOnly) {
            query.read = false;
        }

        const [docs, total, unreadCount] = await Promise.all([
            CustomerNotificationModel.find(query)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            CustomerNotificationModel.countDocuments(query),
            CustomerNotificationModel.countDocuments({ customerId: userId, read: false }),
        ]);

        return {
            items: docs.map(formatDoc),
            total,
            unreadCount,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        };
    }

    /**
     * Mark single or all Customer notifications as read
     */
    async markNotificationRead(userId: string, notificationId?: string) {
        if (notificationId && notificationId !== "read") {
            await CustomerNotificationModel.updateOne(
                { _id: notificationId, customerId: userId },
                { $set: { read: true } }
            );
            emitCustomerNotificationRead(userId, { notificationId });
        } else {
            await CustomerNotificationModel.updateMany(
                { customerId: userId },
                { $set: { read: true } }
            );
            emitCustomerNotificationRead(userId, { all: true });
        }
        return { success: true };
    }

    /**
     * Create Support Grievance Complaint
     */
    async createSupportTicket(
        userId: string,
        data: any,
        files: Express.Multer.File[] = []
    ) {
        return supportTicketService.createTicket(userId, "customer", data, files);
    }

    /**
     * Get Support Tickets for authenticated Customer
     */
    async getSupportTickets(userId: string) {
        return supportTicketService.getUserTickets(userId);
    }

    async getSupportTicketMessages(userId: string, ticketId: string) {
        return supportTicketService.getTicketMessages(ticketId, userId, "customer");
    }

    async sendSupportTicketMessage(
        userId: string,
        ticketId: string,
        senderName: string | undefined,
        text: string,
        files: Express.Multer.File[] = []
    ) {
        return supportTicketService.sendTicketMessage(
            ticketId,
            userId,
            "customer",
            senderName,
            text,
            files
        );
    }
}

export const customerService = new CustomerService();
