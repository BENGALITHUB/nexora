import type { Request, Response, NextFunction } from "express";
import { customerService } from "./customer.service.js";
import { ApiError } from "../../utils/apiError.js";

function parseQueryStr(v: unknown): string | undefined {
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

function parseQueryNum(v: unknown): number | undefined {
    if (typeof v !== "string" || !v.trim()) return undefined;
    const parsed = Number(v);
    return Number.isFinite(parsed) ? parsed : undefined;
}

function parseLocationContext(q: Record<string, unknown>) {
    return {
        city: parseQueryStr(q.city),
        pinCode: parseQueryStr(q.pinCode),
        location: parseQueryStr(q.location),
        latitude: parseQueryNum(q.latitude),
        longitude: parseQueryNum(q.longitude),
    };
}

function getUserId(req: Request): string {
    const auth = (req as any).auth;
    const id = auth?.user?.id || auth?.user?._id?.toString();
    if (!id) {
        throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
    }
    return id;
}

export class CustomerController {
    async getCustomerOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getCustomerOverview(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const overview = await customerService.getCustomerOverview(userId);
            res.status(200).json({ success: true, data: overview.customer });
        } catch (error) {
            next(error);
        }
    }

    async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.updateCustomerProfile(userId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async uploadAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const file = req.file;
            if (!file) {
                throw new ApiError(400, "MISSING_FILE", "Please provide an avatar image file.");
            }
            const data = await customerService.uploadCustomerAvatar(userId, file);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const overview = await customerService.getCustomerOverview(userId);
            res.status(200).json({ success: true, data: overview.customer.preferences });
        } catch (error) {
            next(error);
        }
    }

    async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.updateCustomerSettings(userId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getAvailableLocations(_req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const data = await customerService.getAvailableLocations();
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const q = typeof req.query?.q === "string" ? req.query.q : undefined;
            const data = await customerService.getCategories(q);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getProfessionals(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const q = (req.query || {}) as Record<string, unknown>;
            const availabilityRaw = parseQueryStr(q.availability);
            const availability: "all" | "available" | "unavailable" | undefined =
                availabilityRaw === "available" ||
                availabilityRaw === "unavailable" ||
                availabilityRaw === "all"
                    ? availabilityRaw
                    : undefined;

            const sortRaw = parseQueryStr(q.sortBy);
            const sortBy: "distance" | "rating" | "experience" | "charges" | undefined =
                sortRaw === "distance" ||
                sortRaw === "rating" ||
                sortRaw === "experience" ||
                sortRaw === "charges"
                    ? sortRaw
                    : undefined;

            const filter = {
                category: parseQueryStr(q.category),
                serviceType: parseQueryStr(q.serviceType),
                search: parseQueryStr(q.search) || parseQueryStr(q.q),
                maxDistanceKm: parseQueryNum(q.maxDistanceKm),
                minRating: parseQueryNum(q.minRating),
                minExperience: parseQueryNum(q.minExperience),
                availability,
                maxPrice: parseQueryNum(q.maxPrice),
                sortBy,
                ...parseLocationContext(q),
                acceptingOngoingEnquiries:
                    parseQueryStr(q.acceptingOngoingEnquiries) === "true"
                        ? true
                        : undefined,
                page: parseQueryNum(q.page),
                limit: parseQueryNum(q.limit),
            };

            const wantsPaginated =
                q.paginated === "true" || q.page !== undefined || q.limit !== undefined;
            const data = wantsPaginated
                ? await customerService.discoverProfessionals(filter)
                : await customerService.getProfessionals(filter);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getProfessionalDetail(
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> {
        try {
            const providerId = String((req.params as Record<string, string>)?.providerId || "");
            const q = (req.query || {}) as Record<string, unknown>;
            const data = await customerService.getProfessionalById(
                providerId,
                parseLocationContext(q)
            );
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async checkProviderServiceability(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            getUserId(req);
            const providerId = String(req.params?.providerId || "");
            const latitude =
                typeof req.body?.latitude === "number"
                    ? req.body.latitude
                    : Number(req.body?.latitude);
            const longitude =
                typeof req.body?.longitude === "number"
                    ? req.body.longitude
                    : Number(req.body?.longitude);
            const data = await customerService.checkProviderServiceability(providerId, {
                latitude: Number.isFinite(latitude) ? latitude : undefined,
                longitude: Number.isFinite(longitude) ? longitude : undefined,
            });
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async createServiceRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const files = Array.isArray(req.files)
                ? (req.files as Express.Multer.File[])
                : [];
            const data = await customerService.createServiceRequest(userId, req.body, files);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getServiceRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getServiceRequests(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async cancelServiceRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const offerId = String((req.params as Record<string, string>)?.offerId || "");
            const reason =
                typeof (req.body as any)?.reason === "string"
                    ? (req.body as any).reason
                    : undefined;
            const data = await customerService.cancelServiceRequest(userId, offerId, reason);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const q = (req.query || {}) as Record<string, unknown>;
            const data = await customerService.getBookings(userId, {
                filter: parseQueryStr(q.filter) || "ALL",
                status: parseQueryStr(q.status),
                date: parseQueryStr(q.date),
                dateFrom: parseQueryStr(q.dateFrom),
                dateTo: parseQueryStr(q.dateTo),
            });
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getBookingById(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const bookingId = String((req.params as any)?.bookingId || "");
            const data = await customerService.getBookingById(userId, bookingId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async confirmBookingCompletion(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const bookingId = (req.params as any)?.bookingId;
            const data = await customerService.confirmBookingCompletion(userId, bookingId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async cancelBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const bookingId = (req.params as any)?.bookingId;
            const { reason } = req.body;
            const data = await customerService.cancelBooking(userId, bookingId, reason);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async createManpowerRequirement(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.createManpowerRequirement(userId, req.body);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getManpowerRequirements(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getManpowerRequirements(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getPayments(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getPayments(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async createReview(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.createReview(userId, req.body);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getReviews(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getConversations(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getConversations(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const conversationId = (req.query as any)?.conversationId;
            const data = await customerService.getMessages(userId, conversationId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.sendMessage(userId, req.body);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async markConversationRead(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const conversationId = String((req.params as any)?.conversationId || "");
            const data = await customerService.markConversationRead(userId, conversationId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSavedAddresses(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getSavedAddresses(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async saveAddress(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.saveAddress(userId, req.body);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async setDefaultAddress(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const addressId = (req.params as any)?.addressId;
            const data = await customerService.setDefaultAddress(userId, addressId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async deleteAddress(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const addressId = (req.params as any)?.addressId;
            await customerService.deleteAddress(userId, addressId);
            res.status(200).json({ success: true, message: "Address deleted successfully." });
        } catch (error) {
            next(error);
        }
    }

    async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const q = (req.query || {}) as Record<string, unknown>;
            const wantsPaginated =
                q.paginated === "true" ||
                q.page !== undefined ||
                q.limit !== undefined;
            const data = await customerService.getNotifications(
                userId,
                wantsPaginated
                    ? {
                          paginated: true,
                          page: parseQueryNum(q.page),
                          limit: parseQueryNum(q.limit),
                          type: parseQueryStr(q.type),
                          unreadOnly: q.unreadOnly === "true",
                      }
                    : undefined
            );
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async markNotificationRead(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const notificationId = (req.params as any)?.id;
            const data = await customerService.markNotificationRead(userId, notificationId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async createSupportTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const files = Array.isArray(req.files)
                ? (req.files as Express.Multer.File[])
                : [];
            const data = await customerService.createSupportTicket(userId, req.body, files);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSupportTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getSupportTickets(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSupportTicketMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.getSupportTicketMessages(
                userId,
                String(req.params?.ticketId || "")
            );
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async sendSupportTicketMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const senderName = (req as any).auth?.user?.fullName as string | undefined;
            const files = Array.isArray(req.files)
                ? (req.files as Express.Multer.File[])
                : [];
            const data = await customerService.sendSupportTicketMessage(
                userId,
                String(req.params?.ticketId || ""),
                senderName,
                String(req.body?.text || ""),
                files
            );
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }
}

export const customerController = new CustomerController();
