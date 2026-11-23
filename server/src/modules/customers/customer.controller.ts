import type { Request, Response, NextFunction } from "express";
import { customerService } from "./customer.service.js";
import { ApiError } from "../../utils/apiError.js";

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

    async getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const data = await customerService.getCategories();
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getProfessionals(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const category = (req.query as any)?.category;
            const search = (req.query as any)?.search;
            const data = await customerService.getProfessionals({ category, search });
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async createServiceRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.createServiceRequest(userId, req.body);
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

    async getBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const filter = String((req.query as any)?.filter || "ALL");
            const data = await customerService.getBookings(userId, filter);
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

    async createSupportTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await customerService.createSupportTicket(userId, req.body);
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
}

export const customerController = new CustomerController();
