import type { Request, Response, NextFunction } from "express";
import { providerService } from "./provider.service.js";
import { ApiError } from "../../utils/apiError.js";

function getUserId(req: Request): string {
    const auth = (req as any).auth;
    const id = auth?.user?.id || auth?.user?._id?.toString();
    if (!id) {
        throw new ApiError(401, "UNAUTHORIZED", "Authentication required.");
    }
    return id;
}

export class ProviderController {
    async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.getProfile(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async updateAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.updateAvailability(userId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.updateProfile(userId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async uploadAvatar(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const file = (req as Request & { file?: Express.Multer.File }).file;
            if (!file) {
                throw new ApiError(400, "MISSING_FILE", "Please provide an avatar image file.");
            }
            const data = await providerService.uploadProviderAvatar(userId, file);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async submitKyc(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.submitKyc(userId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async adminUpdateKycStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const providerId = (req.params as any)?.providerId;
            const data = await providerService.adminUpdateKycStatus(providerId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getIncomingRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.getIncomingRequests(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async respondToRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const offerId = (req.params as any)?.offerId;
            const { action, reason } = req.body;
            const data = await providerService.respondToRequest(userId, offerId, action, reason);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const view = typeof req.query?.view === "string" ? req.query.view : undefined;
            const date = typeof req.query?.date === "string" ? req.query.date : undefined;
            const data = await providerService.getSchedule(userId, { view, date });
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const filter = String((req.query as any)?.filter || "ALL");
            const data = await providerService.getBookings(userId, filter);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getBookingLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const bookingId = String(req.params?.bookingId || "");
            const data = await providerService.getBookingLocation(userId, bookingId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getBookingDirections(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const bookingId = String(req.params?.bookingId || "");
            const data = await providerService.getBookingDirections(userId, bookingId, req.body);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async updateBookingStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const bookingId = (req.params as any)?.bookingId;
            const { status, otp, note } = req.body;
            const data = await providerService.updateBookingStatus(userId, bookingId, status, otp, note);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getEarnings(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.getEarnings(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.getNotifications(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async markNotificationRead(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const notificationId = (req.params as any)?.id;
            const data = await providerService.markNotificationRead(userId, notificationId);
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
            const data = await providerService.createSupportTicket(userId, req.body, files);
            res.status(201).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSupportTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.getSupportTickets(userId);
            res.status(200).json({ success: true, data });
        } catch (error) {
            next(error);
        }
    }

    async getSupportTicketMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const userId = getUserId(req);
            const data = await providerService.getSupportTicketMessages(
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
            const data = await providerService.sendSupportTicketMessage(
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

export const providerController = new ProviderController();
