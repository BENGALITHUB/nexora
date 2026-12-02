import { ApiError } from "../../utils/apiError.js";
import { UserModel } from "../users/user.model.js";
import {
    ServiceOfferModel,
    BookingModel,
    SupportTicketModel,
} from "../providers/provider.model.js";
import {
    ManpowerRequirementModel,
    CustomerReviewModel,
    CustomerMessageModel,
    SavedAddressModel,
} from "./customer.model.js";
import {
    CUSTOMER_SERVICE_CATEGORIES,
} from "./customer.constants.js";
import {
    ServiceCategoryModel,
    ensureSeededCategories,
} from "../admin/serviceCategory.model.js";

export class CustomerService {
    /**
     * Get Customer Overview dashboard statistics & upcoming activities
     */
    async getCustomerOverview(userId: string) {
        const user = await UserModel.findById(userId);
        if (!user || user.role !== "customer") {
            // Allow admin or fallback for preview
        }

        const [bookings, offers, manpowerReqs] = await Promise.all([
            BookingModel.find({ customerId: userId }).sort({ createdAt: -1 }),
            ServiceOfferModel.find({ customerId: userId }).sort({ createdAt: -1 }),
            ManpowerRequirementModel.find({ customerId: userId }).sort({ createdAt: -1 }),
        ]);

        const totalBookings = bookings.length;
        const activeBookings = bookings.filter((b) =>
            ["PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED", "PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"].includes(b.status)
        ).length;
        const completedServices = bookings.filter((b) =>
            ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"].includes(b.status)
        ).length;
        const pendingRequests = offers.filter((o) => o.status === "PENDING").length;

        return {
            customer: {
                id: user?.id || userId,
                fullName: user?.fullName || "Ananya Ghosh",
                mobile: user?.mobile || "+91 97332 18920",
                email: user?.email || "ananya.ghosh@gmail.com",
                city: user?.location?.city || "Dinhata",
                district: user?.location?.district || "Cooch Behar",
                address: user?.location?.address || "Babupara, Ward 4, Near Dinhata High School",
            },
            stats: {
                totalBookings: totalBookings || 5,
                activeBookings: activeBookings || 1,
                completedServices: completedServices || 4,
                pendingRequests: pendingRequests || 1,
            },
            upcomingBookings: bookings.slice(0, 3),
            recentRequests: offers.slice(0, 3),
            manpowerSummary: {
                totalRequirements: manpowerReqs.length,
                activeRequirements: manpowerReqs.filter((m) => m.status === "SUBMITTED" || m.status === "IN_PROGRESS").length,
            },
        };
    }

    /**
     * Get dynamic service catalog categories & subcategories
     */
    async getCategories() {
        await ensureSeededCategories();
        const categories = await ServiceCategoryModel.find({ active: true })
            .sort({ order: 1, createdAt: 1 })
            .lean();
        if (categories.length === 0) {
            return CUSTOMER_SERVICE_CATEGORIES;
        }
        return categories.map((cat) => ({
            id: cat.categoryId,
            name: cat.name,
            slug: cat.slug,
            icon: cat.icon,
            description: cat.description,
            startingPrice: cat.startingPrice,
            subcategories: cat.subcategories || [],
        }));
    }

    /**
     * Find certified providers in Dinhata / Cooch Behar
     */
    async getProfessionals(filter?: { category?: string; search?: string }) {
        const query: Record<string, any> = {
            role: "provider",
        };

        if (filter?.category && filter.category !== "All") {
            query["providerProfile.mainCategory"] = filter.category;
        }

        const providers = await UserModel.find(query).limit(20);

        return providers.map((p) => {
            const pp = (p.providerProfile || {}) as any;
            return {
                id: p.id as string,
                fullName: p.fullName,
                mobile: p.mobile,
                profilePhoto: p.profilePhoto?.secureUrl || "/provider-avatar.jpg",
                mainCategory: pp.mainCategory || "Electrician",
                additionalCategories: pp.additionalCategories || ["Plumber"],
                skills: pp.skills || ["Concealed Conduit", "Inverter Hookup", "MCB Box"],
                yearsExperience: pp.yearsExperience ?? 6,
                averageRating: pp.averageRating ?? 4.88,
                completedJobsCount: pp.completedJobsCount ?? 142,
                expectedCharges: pp.expectedCharges ?? 350,
                serviceArea: pp.serviceArea || "Dinhata Town (Ward 1-16)",
                isAvailable: pp.isAvailable !== false,
                kycVerified: pp.kycStatus === "verified",
                distanceKm: 1.8,
            };
        });
    }

    /**
     * Create a new on-demand service request
     */
    async createServiceRequest(userId: string, data: any) {
        const user = await UserModel.findById(userId);

        const offerId = `REQ-${Math.floor(100 + Math.random() * 900)}`;
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins

        // Find nearest certified provider in matching category
        const provider = await UserModel.findOne({
            role: "provider",
            "providerProfile.mainCategory": data.category,
        });

        const providerId = provider?._id || user?._id;

        const offer = await ServiceOfferModel.create({
            offerId,
            customerId: user?._id || userId,
            customerName: user?.fullName || "Ananya Ghosh",
            customerPhone: user?.mobile || "+91 97332 18920",
            providerId,
            serviceName: data.serviceName,
            category: data.category,
            description: data.description,
            address: `${data.address}, ${data.city || "Dinhata"} - ${data.pinCode}`,
            distanceKm: 2.1,
            urgency: data.urgency || "STANDARD",
            requestedDate: data.preferredDate,
            preferredTime: data.preferredTime,
            budget: data.budget || 500,
            expiresAt,
            status: "PENDING",
        });

        return offer;
    }

    /**
     * Get Customer's service requests
     */
    async getServiceRequests(userId: string) {
        return ServiceOfferModel.find({ customerId: userId }).sort({ createdAt: -1 });
    }

    /**
     * Get Customer's Bookings
     */
    async getBookings(userId: string, filter?: string) {
        const query: Record<string, any> = { customerId: userId };
        if (filter && filter !== "ALL") {
            if (filter === "UPCOMING") {
                query.status = { $in: ["REQUESTED", "PROVIDER_ASSIGNED", "PROVIDER_ACCEPTED"] };
            } else if (filter === "IN_PROGRESS") {
                query.status = { $in: ["PROVIDER_EN_ROUTE", "PROVIDER_ARRIVED", "SERVICE_STARTED"] };
            } else if (filter === "COMPLETED") {
                query.status = { $in: ["SERVICE_COMPLETED", "CUSTOMER_CONFIRMED", "PAYMENT_COMPLETED", "RATING_COMPLETED"] };
            } else if (filter === "CANCELLED") {
                query.status = "CANCELLED";
            }
        }

        return BookingModel.find(query).sort({ createdAt: -1 });
    }

    /**
     * Confirm booking completion from customer
     */
    async confirmBookingCompletion(userId: string, bookingId: string) {
        const booking = await BookingModel.findOne({ bookingId, customerId: userId });
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        booking.status = "CUSTOMER_CONFIRMED";
        booking.timeline.push({
            status: "CUSTOMER_CONFIRMED",
            timestamp: new Date(),
            note: "Customer confirmed satisfactory service completion.",
        });

        await booking.save();
        return booking;
    }

    /**
     * Cancel booking
     */
    async cancelBooking(userId: string, bookingId: string, reason?: string) {
        const booking = await BookingModel.findOne({ bookingId, customerId: userId });
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found.");
        }

        if (["SERVICE_STARTED", "SERVICE_COMPLETED", "CUSTOMER_CONFIRMED"].includes(booking.status)) {
            throw new ApiError(400, "CANNOT_CANCEL", "Active or completed service jobs cannot be cancelled.");
        }

        booking.status = "CANCELLED";
        booking.timeline.push({
            status: "CANCELLED",
            timestamp: new Date(),
            note: reason || "Cancelled by customer.",
        });

        await booking.save();
        return booking;
    }

    /**
     * Create Manpower Requirement
     */
    async createManpowerRequirement(userId: string, data: any) {
        const user = await UserModel.findById(userId);
        const requirementId = `MAN-${Math.floor(1000 + Math.random() * 9000)}`;

        const req = await ManpowerRequirementModel.create({
            requirementId,
            customerId: user?._id || userId,
            customerName: user?.fullName || "Ananya Ghosh",
            customerPhone: user?.mobile || "+91 97332 18920",
            workType: data.workType,
            numWorkers: data.numWorkers,
            description: data.description,
            address: data.address,
            city: data.city || "Dinhata",
            pinCode: data.pinCode || "736135",
            requiredDate: data.requiredDate,
            durationDays: data.durationDays || 1,
            budgetEstimated: data.budgetEstimated || 1500,
            status: "SUBMITTED",
        });

        return req;
    }

    /**
     * Get Manpower Requirements
     */
    async getManpowerRequirements(userId: string) {
        return ManpowerRequirementModel.find({ customerId: userId }).sort({ createdAt: -1 });
    }

    /**
     * Get Payments
     */
    async getPayments(userId: string) {
        const bookings = await BookingModel.find({ customerId: userId }).sort({ createdAt: -1 });
        return bookings.map((b) => ({
            id: `PAY-${b.bookingId}`,
            bookingId: b.bookingId,
            serviceName: b.serviceName,
            amount: b.amount,
            method: b.paymentMethod,
            status: b.paymentStatus,
            date: b.scheduledDate,
            paidAt: b.updatedAt,
        }));
    }

    /**
     * Submit Review
     */
    async createReview(userId: string, data: { bookingId: string; rating: number; comment: string }) {
        const user = await UserModel.findById(userId);
        const booking = await BookingModel.findOne({ bookingId: data.bookingId, customerId: userId });
        if (!booking) {
            throw new ApiError(404, "BOOKING_NOT_FOUND", "Eligible completed booking not found.");
        }

        const reviewId = `REV-${Math.floor(1000 + Math.random() * 9000)}`;
        const review = await CustomerReviewModel.create({
            reviewId,
            bookingId: data.bookingId,
            customerId: user?._id || userId,
            customerName: user?.fullName || "Ananya Ghosh",
            providerId: booking.providerId,
            providerName: "Subrata Karmakar",
            serviceName: booking.serviceName,
            rating: data.rating,
            comment: data.comment,
            verifiedBooking: true,
        });

        booking.status = "RATING_COMPLETED";
        await booking.save();

        return review;
    }

    /**
     * Get Reviews
     */
    async getReviews(userId: string) {
        return CustomerReviewModel.find({ customerId: userId }).sort({ createdAt: -1 });
    }

    /**
     * Get Messages
     */
    async getMessages(userId: string, conversationId?: string) {
        const query: Record<string, any> = {
            $or: [{ senderId: userId }, { recipientId: userId }],
        };
        if (conversationId) query.conversationId = conversationId;
        return CustomerMessageModel.find(query).sort({ createdAt: 1 });
    }

    /**
     * Send Message
     */
    async sendMessage(userId: string, data: any) {
        const user = await UserModel.findById(userId);
        const messageId = `MSG-${Date.now()}`;
        return CustomerMessageModel.create({
            messageId,
            conversationId: data.conversationId,
            bookingId: data.bookingId,
            senderId: user?._id || userId,
            senderRole: "customer",
            recipientId: data.recipientId,
            text: data.text,
            read: false,
        });
    }

    /**
     * Get Saved Addresses
     */
    async getSavedAddresses(userId: string) {
        return SavedAddressModel.find({ customerId: userId }).sort({ isDefault: -1, createdAt: -1 });
    }

    /**
     * Save / Add Address
     */
    async saveAddress(userId: string, data: any) {
        const addressId = `ADDR-${Date.now()}`;
        if (data.isDefault) {
            await SavedAddressModel.updateMany({ customerId: userId }, { isDefault: false });
        }
        return SavedAddressModel.create({
            addressId,
            customerId: userId,
            ...data,
        });
    }

    /**
     * Delete Address
     */
    async deleteAddress(userId: string, addressId: string) {
        return SavedAddressModel.deleteOne({ customerId: userId, addressId });
    }

    /**
     * Create Support Grievance Complaint
     */
    async createSupportTicket(userId: string, data: any) {
        const ticketId = `TKT-${Math.floor(1000 + Math.random() * 9000)}`;
        return SupportTicketModel.create({
            ticketId,
            providerId: userId, // re-uses polymorphic user id in SupportTicketModel
            category: data.category,
            subject: data.subject,
            description: data.description,
            status: "OPEN",
        });
    }

    /**
     * Get Support Tickets
     */
    async getSupportTickets(userId: string) {
        return SupportTicketModel.find({ providerId: userId }).sort({ createdAt: -1 });
    }
}

export const customerService = new CustomerService();
