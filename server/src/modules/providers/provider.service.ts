import { ApiError } from "../../utils/apiError.js";
import { UserModel, type UserDocument } from "../users/user.model.js";
import {
    ServiceOfferModel,
    BookingModel,
    ProviderNotificationModel,
    SupportTicketModel,
} from "./provider.model.js";
import { createCustomerNotification } from "../customers/notificationDispatcher.js";
import {
    PLATFORM_COMMISSION_PERCENT,
    type BookingStatus,
} from "./provider.constants.js";
import { getPlatformPreferences } from "../admin/platformPreferences.model.js";
import { matchingService } from "../matching/matching.service.js";
import { supportTicketService } from "../support/supportTicket.service.js";
import { archiveBookingChatProof } from "../chat/chatProof.service.js";
import { emitChatEnded } from "../../socket/chatEmitter.js";
import {
    sendKycStatusEmail,
    sendAccountActivation,
    type KycStatusType,
} from "../../services/email/email.service.js";
import {
    generateSecureTemporaryPassword,
    hashPassword,
} from "../../utils/passwords.js";

export class ProviderService {
    /**
     * Get provider's profile, availability, KYC, and operational stats
     */
    async getProfile(userId: string) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        const profile = (user.providerProfile || {}) as any;
        return {
            id: user.id as string,
            email: user.email,
            fullName: user.fullName,
            mobile: user.mobile,
            role: user.role,
            status: user.status,
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            location: user.location || {
                address: "Station Road, Ward 5",
                city: "Dinhata",
                district: "Cooch Behar",
                state: "West Bengal",
                pinCode: "736135",
            },
            profilePhoto: user.profilePhoto?.secureUrl || null,
            providerProfile: {
                mainCategory: profile.mainCategory || "Electrician",
                additionalCategories: profile.additionalCategories || ["Plumber"],
                skills: profile.skills || ["Inverter Wiring", "MCB Installation", "Concealed Conduit", "Earthing Check"],
                yearsExperience: profile.yearsExperience ?? 6,
                serviceArea: profile.serviceArea || "Dinhata Town (Ward 1-16)",
                workingStart: profile.workingStart || "08:00",
                workingEnd: profile.workingEnd || "20:00",
                expectedCharges: profile.expectedCharges ?? 350,
                availability: profile.availability || "available",
                isAvailable: profile.isAvailable !== false,
                kycStatus: profile.kycStatus || "pending",
                kycRemarks: profile.kycRemarks || null,
                kycSubmittedAt: profile.kycSubmittedAt || user.createdAt,
                identityDocumentType: profile.identityDocumentType || "Aadhaar Card",
                bankAccountName: profile.bankAccountName || user.fullName,
                bankAccountLast4: profile.bankAccountLast4 || "4812",
                bankIfsc: profile.bankIfsc || "SBIN0000068",
                todayBookingsCount: profile.todayBookingsCount ?? 0,
                completedJobsCount: profile.completedJobsCount ?? 0,
                averageRating: profile.averageRating ?? 0,
                totalEarnings: profile.totalEarnings ?? 0,
                pendingSettlements: profile.pendingSettlements ?? 0,
            },
        };
    }

    /**
     * Update real-time availability & working schedule
     */
    async updateAvailability(userId: string, data: {
        isAvailable: boolean;
        availabilityStatus?: "available" | "unavailable" | "on_break";
        workingStart?: string;
        workingEnd?: string;
        serviceDays?: string[];
        temporaryOffDate?: string | null;
    }) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        profile.isAvailable = data.isAvailable;
        if (data.availabilityStatus) profile.availability = data.availabilityStatus;
        if (data.workingStart) profile.workingStart = data.workingStart;
        if (data.workingEnd) profile.workingEnd = data.workingEnd;

        await user.save();

        return {
            isAvailable: profile.isAvailable,
            availability: profile.availability,
            workingStart: profile.workingStart,
            workingEnd: profile.workingEnd,
            message: data.isAvailable
                ? "Your status is now ACTIVE. You can receive local matching requests."
                : "Your status is set to OFFLINE. New matching offers are paused.",
        };
    }

    /**
     * Update provider personal and trade profile details
     */
    async updateProfile(userId: string, data: Record<string, any>) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        if (data.fullName) user.fullName = data.fullName;
        if (data.mobile) user.mobile = data.mobile;

        const loc = (user.location = (user.location || ({} as any))) as any;
        if (data.address) loc.address = data.address;
        if (data.city) loc.city = data.city;
        if (data.pinCode) loc.pinCode = data.pinCode;

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        if (data.mainCategory) profile.mainCategory = data.mainCategory;
        if (data.additionalCategories) profile.additionalCategories = data.additionalCategories;
        if (data.skills) profile.skills = data.skills;
        if (data.yearsExperience !== undefined) profile.yearsExperience = data.yearsExperience;
        if (data.expectedCharges !== undefined) profile.expectedCharges = data.expectedCharges;
        if (data.serviceArea) profile.serviceArea = data.serviceArea;

        await user.save();
        return this.getProfile(userId);
    }

    /**
     * Submit or resubmit KYC verification documentation
     */
    async submitKyc(userId: string, data: {
        identityDocumentType: string;
        panNumber?: string;
        bankAccountName: string;
        bankAccountNumber: string;
        bankIfsc: string;
        bankName: string;
        remarks?: string;
    }) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        profile.identityDocumentType = data.identityDocumentType;
        if (data.panNumber) profile.panLast4 = data.panNumber.slice(-4);
        profile.bankAccountName = data.bankAccountName;
        profile.bankAccountLast4 = data.bankAccountNumber.slice(-4);
        profile.bankIfsc = data.bankIfsc;
        profile.kycStatus = "pending";
        profile.kycRemarks = data.remarks || "Resubmitted documents awaiting inspection.";
        profile.kycSubmittedAt = new Date();

        await user.save();

        // Trigger Google SMTP KYC Email Notification
        await sendKycStatusEmail(user.email, {
            providerName: user.fullName,
            status: "submitted",
            remarks: data.remarks,
        });

        // Add In-App Notification
        await ProviderNotificationModel.create({
            recipientId: user._id,
            type: "KYC",
            title: "KYC Application Submitted",
            message: "Your verification dossier has been submitted to the regional operations desk in Cooch Behar.",
            link: "/provider/kyc",
            read: false,
        });

        return {
            kycStatus: "pending",
            message: "KYC documents submitted successfully. Confirmation email sent.",
        };
    }

    /**
     * Admin KYC Status Transition Handler (triggers Google SMTP Email Notification)
     */
    async adminUpdateKycStatus(providerId: string, data: {
        status: KycStatusType;
        remarks?: string;
        resubmissionInstructions?: string;
    }) {
        const user = await UserModel.findById(providerId).select("+passwordHash");
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
        }

        const profile = (user.providerProfile = (user.providerProfile || ({} as any))) as any;
        profile.kycStatus = data.status === "approved" ? "verified" : data.status;
        profile.kycRemarks = data.remarks || "";
        profile.kycReviewedAt = new Date();

        let temporaryPassword: string | undefined;

        if (data.status === "approved") {
            if (user.approvalStatus === "approved" && user.accountStatus === "active") {
                user.status = "active";
                user.activationEmailPending = true;
            }
        } else if (data.status === "rejected") {
            user.status = "rejected";
        }

        await user.save();

        // Send Google SMTP Notification
        if (data.status === "approved" && user.approvalStatus === "approved") {
            await sendAccountActivation(user);
        }
        await sendKycStatusEmail(user.email, {
            providerName: user.fullName,
            status: data.status,
            remarks: data.remarks,
            resubmissionInstructions: data.resubmissionInstructions,
            credentials: {
                email: user.email,
                temporaryPassword,
                expiresDays: 7,
            },
        });

        // Add in-app notification
        const titles: Record<KycStatusType, string> = {
            submitted: "KYC Submitted",
            under_review: "KYC Under Active Review",
            approved: "KYC Approved — Account Active!",
            rejected: "KYC Verification Failed",
            resubmission_required: "KYC Resubmission Required",
        };

        await ProviderNotificationModel.create({
            recipientId: user._id,
            type: "KYC",
            title: titles[data.status] || "KYC Status Updated",
            message: data.remarks || `Your KYC status has changed to ${data.status}.`,
            link: "/provider/kyc",
            read: false,
        });

        return {
            providerId: user.id,
            kycStatus: profile.kycStatus,
            accountStatus: user.status,
            message: `KYC status updated to ${data.status} and email sent.`,
        };
    }

    /**
     * Get incoming service requests/offers
     */
    async getIncomingRequests(userId: string) {
        const now = new Date();
        const offers: any[] = await ServiceOfferModel.find({
            $or: [
                { providerId: userId, status: "PENDING", dispatchOffers: { $size: 0 } },
                { dispatchOffers: { $elemMatch: { providerId: userId, status: "PENDING" } } },
            ],
            status: "PENDING",
            "matchingMeta.isPaused": { $ne: true },
            expiresAt: { $gt: now },
        }).sort({ createdAt: -1 });

        return offers.map((offer) => {
            const myOffer = Array.isArray(offer.dispatchOffers)
                ? offer.dispatchOffers.find(
                      (d: any) =>
                          String(d.providerId) === String(userId) && d.status === "PENDING"
                  )
                : null;
            const distanceVal =
                typeof myOffer?.distanceKm === "number" ? myOffer.distanceKm : offer.distanceKm;
            const effectiveExpiry = myOffer?.expiresAt || offer.expiresAt;

            return {
                id: offer.offerId,
                dispatchId:
                    offer.matchingMeta?.dispatchId ||
                    `DSP-${String(offer.offerId || "").replace(/^REQ-/, "")}`,
                roundBand: myOffer?.roundBand ?? offer.matchingMeta?.currentRound ?? 1,
                batchNumber: myOffer?.batchNumber ?? offer.matchingMeta?.batchNumber ?? 1,
                customer: offer.customerName,
                phone: offer.customerPhone,
                service: offer.serviceName,
                category: offer.category,
                subcategory: offer.subcategory,
                description: offer.description,
                location: offer.address,
                distanceKm: distanceVal ?? null,
                distance:
                    typeof distanceVal === "number" ? `${distanceVal} km away` : "Local zone",
                date: offer.requestedDate,
                time: offer.preferredTime,
                urgency: offer.urgency,
                budget: offer.budget ? `₹${offer.budget}` : "Standard tariff",
                expiresAt: new Date(effectiveExpiry).toISOString(),
                status: offer.status,
            };
        });
    }

    /**
     * Accept or reject incoming service offer (concurrency-safe atomic acceptance)
     */
    async respondToRequest(userId: string, offerId: string, action: "accept" | "reject", reason?: string) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
        }

        const existingOffer: any = await ServiceOfferModel.findOne({
            offerId,
            $or: [
                { providerId: userId },
                { "dispatchOffers.providerId": userId },
            ],
        });
        if (!existingOffer) {
            throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found or no longer available.");
        }

        if (
            existingOffer.status === "ACCEPTED" ||
            existingOffer.dispatchStatus === "PROVIDER_ACCEPTED" ||
            existingOffer.dispatchStatus === "ASSIGNED" ||
            (Array.isArray(existingOffer.dispatchOffers) &&
                existingOffer.dispatchOffers.some((d: any) => d.status === "ACCEPTED"))
        ) {
            throw new ApiError(409, "OFFER_ALREADY_ASSIGNED", "Another provider has already accepted this request.");
        }

        if (
            existingOffer.status !== "PENDING" ||
            existingOffer.matchingMeta?.isPaused ||
            existingOffer.expiresAt < new Date()
        ) {
            throw new ApiError(400, "OFFER_EXPIRED", "This offer has already expired, been paused, or been assigned.");
        }

        if (Array.isArray(existingOffer.dispatchOffers) && existingOffer.dispatchOffers.length > 0) {
            const myOffer = existingOffer.dispatchOffers.find(
                (d: any) => String(d.providerId) === String(userId) && d.status === "PENDING"
            );
            if (!myOffer || (myOffer.expiresAt && new Date(myOffer.expiresAt) < new Date())) {
                throw new ApiError(400, "OFFER_EXPIRED", "Your dispatch offer is no longer active.");
            }
        }

        if (action === "reject") {
            let shouldEscalate = false;
            if (Array.isArray(existingOffer.dispatchOffers) && existingOffer.dispatchOffers.length > 0) {
                existingOffer.dispatchOffers = existingOffer.dispatchOffers.map((d: any) =>
                    String(d.providerId) === String(userId)
                        ? { ...d, status: "DECLINED", respondedAt: new Date(), declineReason: reason }
                        : d
                );
                const stillPending = existingOffer.dispatchOffers.some((d: any) => d.status === "PENDING");
                if (!stillPending) {
                    const settings = await matchingService.getMatchingSettings().catch(() => null);
                    if (settings?.autoReassign) {
                        existingOffer.dispatchStatus = "MATCHING";
                        shouldEscalate = true;
                    } else {
                        existingOffer.status = "NO_MATCH";
                        existingOffer.dispatchStatus = "NO_MATCH";
                    }
                }
            } else {
                existingOffer.status = "REJECTED";
                existingOffer.dispatchStatus = "NO_MATCH";
            }
            existingOffer.history = existingOffer.history || [];
            existingOffer.history.push({
                previousState: "OFFER_SENT",
                nextState: existingOffer.dispatchStatus || "NO_MATCH",
                actorId: user._id,
                actorRole: "provider",
                actorName: user.fullName,
                reason: reason || "Provider declined offer.",
                timestamp: new Date(),
            });
            await existingOffer.save();

            if (shouldEscalate) {
                await matchingService
                    .dispatchNextBatch({
                        offerId,
                        actor: { role: "system", name: "NEXORA Matching Engine" },
                        requestedRound: existingOffer.matchingMeta?.currentRound ?? 1,
                        allowActiveOverwrite: true,
                    })
                    .catch(() => {});
            }

            return {
                offerId,
                status: "REJECTED",
                message: "Service offer declined.",
            };
        }

        // Action is accept: verify provider eligibility
        if (user.status !== "active" || user.providerProfile?.kycStatus !== "verified") {
            throw new ApiError(403, "PROVIDER_NOT_VERIFIED", "Your KYC must be verified before you can accept customer bookings.");
        }

        // Atomic lock so only ONE provider can win this request
        const offer: any = await ServiceOfferModel.findOneAndUpdate(
            {
                offerId,
                status: "PENDING",
                expiresAt: { $gt: new Date() },
                $or: [
                    { providerId: userId },
                    { dispatchOffers: { $elemMatch: { providerId: userId, status: "PENDING" } } },
                ],
            },
            {
                $set: {
                    status: "ACCEPTED",
                    dispatchStatus: "PROVIDER_ACCEPTED",
                    providerId: user._id,
                    "matchingMeta.providerAssignedName": user.fullName,
                },
            },
            { new: true }
        );

        if (!offer) {
            throw new ApiError(409, "OFFER_ALREADY_ASSIGNED", "Another provider has already accepted this request.");
        }

        // Close competing offers
        if (Array.isArray(offer.dispatchOffers) && offer.dispatchOffers.length > 0) {
            offer.dispatchOffers = offer.dispatchOffers.map((d: any) => ({
                ...d,
                status:
                    String(d.providerId) === String(userId)
                        ? "ACCEPTED"
                        : d.status === "PENDING"
                          ? "CLOSED"
                          : d.status,
                respondedAt: String(d.providerId) === String(userId) ? new Date() : d.respondedAt,
            }));
        }
        offer.history = offer.history || [];
        offer.history.push({
            previousState: "OFFER_SENT",
            nextState: "PROVIDER_ACCEPTED",
            actorId: user._id,
            actorRole: "provider",
            actorName: user.fullName,
            reason: `Accepted by ${user.fullName}`,
            timestamp: new Date(),
        });
        await offer.save();

        const existingBooking =
            (offer.bookingId
                ? await BookingModel.findOne({ bookingId: offer.bookingId })
                : null) ||
            (await BookingModel.findOne({ offerId: offer.offerId }));

        const amount = offer.budget ?? existingBooking?.amount ?? 350;
        const prefs = await getPlatformPreferences().catch(() => null);
        const commissionRate =
            prefs?.commission?.standardCommissionPercent ?? PLATFORM_COMMISSION_PERCENT;
        const commission = Math.round((amount * commissionRate) / 100);
        const providerNet = amount - commission;

        let booking;
        if (existingBooking) {
            existingBooking.providerId = user._id;
            existingBooking.amount = amount;
            existingBooking.commission = commission;
            existingBooking.providerNet = providerNet;
            existingBooking.status = "PROVIDER_ACCEPTED";
            if (!existingBooking.serviceOtp) {
                existingBooking.serviceOtp = `${Math.floor(1000 + Math.random() * 9000)}`;
            }
            existingBooking.timeline.push(
                {
                    status: "PROVIDER_ASSIGNED",
                    note: "Matched with nearest certified technician",
                },
                {
                    status: "PROVIDER_ACCEPTED",
                    note: `Accepted by ${user.fullName}`,
                }
            );
            booking = await existingBooking.save();
        } else {
            try {
                booking = await BookingModel.create({
                    bookingId: `BK-${Math.floor(100000 + Math.random() * 900000)}`,
                    offerId: offer.offerId,
                    providerId: user._id,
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
                    status: "PROVIDER_ACCEPTED",
                    serviceOtp: `${Math.floor(1000 + Math.random() * 9000)}`,
                    timeline: [
                        { status: "REQUESTED", note: "Customer placed request" },
                        {
                            status: "PROVIDER_ASSIGNED",
                            note: "Matched with nearest certified technician",
                        },
                        { status: "PROVIDER_ACCEPTED", note: `Accepted by ${user.fullName}` },
                    ],
                });
            } catch (err: any) {
                if (err?.code === 11000) {
                    booking = await BookingModel.findOne({ offerId: offer.offerId });
                }
                if (!booking) throw err;
            }
        }

        if (booking && !offer.bookingId) {
            await ServiceOfferModel.updateOne(
                { _id: offer._id },
                { $set: { bookingId: booking.bookingId } }
            );
        }

        // Add notification
        await ProviderNotificationModel.create({
            recipientId: user._id,
            type: "BOOKING",
            title: `Booking Confirmed: ${booking.bookingId}`,
            message: `You accepted ${booking.serviceName} for ${booking.customerName} on ${booking.scheduledDate}.`,
            link: "/provider/bookings",
            read: false,
        });

        if (offer.customerId) {
            await createCustomerNotification(
                offer.customerId,
                "BOOKING",
                `Booking Confirmed: ${booking.bookingId}`,
                `${user.fullName} accepted your ${booking.serviceName} request for ${booking.scheduledDate} at ${booking.scheduledTime}.`,
                `/customer/bookings/${booking.bookingId}`,
                {
                    emailEventType: "BOOKING_ACCEPTED",
                    idempotencyKey: `booking-accept-${booking.bookingId}`,
                }
            );
        }

        return {
            offerId,
            bookingId: booking.bookingId,
            status: "PROVIDER_ACCEPTED",
            message: "Request successfully accepted! Booking created.",
            booking,
        };
    }

    /**
     * Get provider's assigned bookings
     */
    async getBookings(userId: string, filter?: string) {
        const query: Record<string, any> = { providerId: userId };
        if (filter && filter !== "ALL") {
            if (filter === "UPCOMING") {
                query.status = { $in: ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"] };
            } else if (filter === "IN_PROGRESS") {
                query.status = { $in: ["PROVIDER_ARRIVED", "SERVICE_STARTED"] };
            } else if (filter === "COMPLETED") {
                query.status = { $in: ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"] };
            } else if (filter === "CANCELLED") {
                query.status = "CANCELLED";
            }
        }

        return BookingModel.find(query).sort({ scheduledDate: -1, createdAt: -1 });
    }

    /**
     * Update booking lifecycle stage
     */
    async updateBookingStatus(userId: string, bookingId: string, nextStatus: BookingStatus, otp?: string, note?: string) {
        const booking = await BookingModel.findOne({ bookingId, providerId: userId });
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        // Verify OTP if starting service
        if (nextStatus === "SERVICE_STARTED") {
            if (otp && otp !== booking.serviceOtp) {
                throw new ApiError(400, "INVALID_OTP", "The customer start-job OTP entered is incorrect.");
            }
        }

        booking.status = nextStatus;
        booking.timeline.push({
            status: nextStatus,
            timestamp: new Date(),
            note: note || `Status updated to ${nextStatus}`,
        });

        if (nextStatus === "PAYMENT_COMPLETED" || nextStatus === "SERVICE_COMPLETED") {
            booking.paymentStatus = "PAID";
        }

        await booking.save();

        if (nextStatus === "PROVIDER_ARRIVED") {
            emitChatEnded({
                conversationId: `CONV-${booking.bookingId}`,
                bookingId: booking.bookingId,
                reason: "Chat ended when the provider arrived at the customer's location.",
                customerId: booking.customerId ? String(booking.customerId) : undefined,
                providerId: booking.providerId ? String(booking.providerId) : undefined,
            });
            await archiveBookingChatProof(booking).catch((err) => {
                console.warn(
                    `[ChatProof] Failed to archive chat photo for ${booking.bookingId}:`,
                    err instanceof Error ? err.message : err
                );
            });
        }

        if (booking.customerId) {
            const eventMap: Record<
                string,
                | "PROVIDER_ARRIVED"
                | "SERVICE_COMPLETED"
                | "PAYMENT_COMPLETED"
                | "BOOKING_CANCELLED"
                | undefined
            > = {
                PROVIDER_ARRIVED: "PROVIDER_ARRIVED",
                SERVICE_COMPLETED: "SERVICE_COMPLETED",
                PAYMENT_COMPLETED: "PAYMENT_COMPLETED",
                CANCELLED: "BOOKING_CANCELLED",
            };
            const emailEventType = eventMap[nextStatus];
            await createCustomerNotification(
                booking.customerId,
                nextStatus === "PAYMENT_COMPLETED" ? "PAYMENT" : "BOOKING",
                `Booking ${booking.bookingId}: ${nextStatus.replace(/_/g, " ")}`,
                note ||
                    `Status for ${booking.serviceName} updated to ${nextStatus.replace(/_/g, " ")}.`,
                `/customer/bookings/${booking.bookingId}`,
                emailEventType
                    ? {
                          emailEventType,
                          idempotencyKey: `booking-${booking.bookingId}-${nextStatus}`,
                      }
                    : undefined
            );
        }

        return booking;
    }

    /**
     * Get financial earnings summary & settlement ledger
     */
    async getEarnings(userId: string) {
        const user = await UserModel.findById(userId);
        const bookings = await BookingModel.find({
            providerId: userId,
            status: { $in: ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"] },
        }).sort({ createdAt: -1 });

        const providerProfile = (user?.providerProfile || {}) as any;
        const totalGross = bookings.reduce((sum, b) => sum + (b.amount || 0), 0) || (providerProfile.totalEarnings ?? 0);
        const prefs = await getPlatformPreferences().catch(() => null);
        const commissionRate = prefs?.commission?.standardCommissionPercent ?? PLATFORM_COMMISSION_PERCENT;
        const commissionTotal = Math.round((totalGross * commissionRate) / 100);
        const netEarnings = totalGross - commissionTotal;

        return {
            totalEarnings: `₹${netEarnings.toLocaleString("en-IN")}`,
            grossVolume: `₹${totalGross.toLocaleString("en-IN")}`,
            platformCommission: `₹${commissionTotal.toLocaleString("en-IN")} (${commissionRate}%)`,
            monthEarnings: `₹${netEarnings.toLocaleString("en-IN")}`,
            weekEarnings: "₹0",
            pendingSettlements: "₹3,420",
            completedSettlements: `₹${(netEarnings - 3420).toLocaleString("en-IN")}`,
            settlementCycle: "Every Tuesday & Friday via Bank IMPS",
            bankDetails: {
                accountName: user?.providerProfile?.bankAccountName || user?.fullName || "Verified Technician",
                accountLast4: user?.providerProfile?.bankAccountLast4 || "4812",
                ifsc: user?.providerProfile?.bankIfsc || "SBIN0000068",
                bankName: "State Bank of India (Dinhata Branch)",
            },
        };
    }

    /**
     * Get in-app notifications
     */
    async getNotifications(userId: string) {
        return ProviderNotificationModel.find({ recipientId: userId }).sort({ createdAt: -1 }).limit(30);
    }

    /**
     * Mark notification read
     */
    async markNotificationRead(userId: string, notificationId?: string) {
        if (notificationId) {
            await ProviderNotificationModel.updateOne(
                { _id: notificationId, recipientId: userId },
                { $set: { read: true } }
            );
        } else {
            await ProviderNotificationModel.updateMany(
                { recipientId: userId },
                { $set: { read: true } }
            );
        }
        return { success: true };
    }

    /**
     * Create help & support grievance ticket
     */
    async createSupportTicket(
        userId: string,
        data: {
            category: "PAYMENT_DISPUTE" | "CUSTOMER_ISSUE" | "KYC_INQUIRY" | "APP_ISSUE" | "SAFETY_REPORT";
            subject: string;
            description: string;
        },
        files: Express.Multer.File[] = []
    ) {
        return supportTicketService.createTicket(userId, "provider", data, files);
    }

    /**
     * Get provider support tickets
     */
    async getSupportTickets(userId: string) {
        return supportTicketService.getUserTickets(userId);
    }

    async getSupportTicketMessages(userId: string, ticketId: string) {
        return supportTicketService.getTicketMessages(ticketId, userId, "provider");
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
            "provider",
            senderName,
            text,
            files
        );
    }
}

export const providerService = new ProviderService();
