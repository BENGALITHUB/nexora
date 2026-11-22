import type { NextFunction, Request, Response } from "express";
import { authenticateAccess } from "../modules/auth/session.service.js";

export async function authenticate(
    req: Request,
    _res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const auth = await authenticateAccess(req);
        (req as Request & { auth: typeof auth }).auth = auth;
        next();
    } catch (error) {
        next(error);
    }
}
