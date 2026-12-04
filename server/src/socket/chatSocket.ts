import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import type { Server as SocketIOServer, Socket } from "socket.io";
import { env } from "../config/environment.js";
import { AuthSessionModel } from "../modules/auth/authSession.model.js";
import { isEligiblePublicAccount } from "../modules/auth/passwordPolicy.js";
import {
    ACCESS_COOKIE,
    ADMIN_ACCESS_COOKIE,
} from "../modules/auth/session.service.js";
import { UserModel } from "../modules/users/user.model.js";
import {
    BookingModel,
    SupportTicketModel,
} from "../modules/providers/provider.model.js";
import { getPlatformPreferences } from "../modules/admin/platformPreferences.model.js";
import {
    DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE,
    evaluateBookingChatAccess,
    extractBookingIdFromConversation,
} from "../modules/customers/chatPolicy.js";
import { customerService } from "../modules/customers/customer.service.js";
import { setChatIo } from "./chatEmitter.js";

interface SocketAuthData {
    userId: string;
    role: string;
    fullName: string;
}

function parseCookieHeader(rawHeader: string): Record<string, string> {
    const result: Record<string, string> = {};
    for (const part of rawHeader.split(";")) {
        const idx = part.indexOf("=");
        if (idx <= 0) continue;
        const key = part.slice(0, idx).trim();
        const val = part.slice(idx + 1).trim();
        try {
            result[key] = decodeURIComponent(val);
        } catch {
            result[key] = val;
        }
    }
    return result;
}

function unsignAccessCookie(
    rawHeader?: string,
    cookieName: string = ACCESS_COOKIE
): string | null {
    if (!rawHeader) return null;
    const parsed = parseCookieHeader(rawHeader);
    const rawCookie = parsed[cookieName];
    if (!rawCookie) return null;
    if (rawCookie.startsWith("s:")) {
        const unsigned = (
            cookieParser as unknown as {
                signedCookie: (str: string, secret: string) => string | false;
            }
        ).signedCookie(rawCookie, env.COOKIE_SECRET);
        return typeof unsigned === "string" ? unsigned : null;
    }
    return rawCookie;
}

export async function authenticateSocketHandshake(
    cookieHeader?: string,
    portal?: string
): Promise<SocketAuthData> {
    const cookieName =
        portal === "admin" ? ADMIN_ACCESS_COOKIE : ACCESS_COOKIE;
    const token = unsignAccessCookie(cookieHeader, cookieName);
    if (!token) {
        throw new Error("UNAUTHENTICATED");
    }

    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload & {
        sub?: string;
        sid?: string;
        role?: string;
        type?: string;
    };

    if (payload.type !== "access" || !payload.sid || !payload.sub) {
        throw new Error("UNAUTHENTICATED");
    }

    const [session, user] = await Promise.all([
        AuthSessionModel.findOne({
            sessionId: payload.sid,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
        }).lean(),
        UserModel.findById(payload.sub).select("+passwordVersion"),
    ]);

    if (!session || !user) {
        throw new Error("SESSION_EXPIRED");
    }

    if (portal === "admin" && user.role !== "admin") {
        throw new Error("UNAUTHORIZED");
    }

    if (portal !== "admin" && user.role === "admin") {
        throw new Error("UNAUTHORIZED");
    }

    if (
        user.role !== "admin" &&
        (!isEligiblePublicAccount(user) ||
            (session.passwordVersion ?? null) !== (user.passwordVersion ?? null))
    ) {
        throw new Error("UNAUTHORIZED");
    }

    return {
        userId: user.id as string,
        role: user.role as string,
        fullName: user.fullName as string,
    };
}

export function attachChatSocket(io: SocketIOServer): void {
    setChatIo(io);

    io.use(async (socket, next) => {
        try {
            const portal =
                typeof socket.handshake.auth?.portal === "string"
                    ? socket.handshake.auth.portal
                    : undefined;
            const auth = await authenticateSocketHandshake(
                socket.handshake.headers.cookie,
                portal
            );
            (socket.data as SocketAuthData) = auth;
            next();
        } catch {
            next(new Error("Authentication required for realtime chat."));
        }
    });

    io.on("connection", (socket: Socket) => {
        const auth = socket.data as SocketAuthData;
        if (auth?.userId) {
            void socket.join(`user:${auth.userId}`);
        }

        socket.on(
            "chat:join",
            async (
                payload: { conversationId?: string; bookingId?: string },
                ack?: (res: Record<string, unknown>) => void
            ) => {
                try {
                    const conversationId = String(payload?.conversationId || "").trim();
                    const bookingId = extractBookingIdFromConversation(
                        conversationId,
                        payload?.bookingId
                    );
                    if (!bookingId) {
                        ack?.({
                            ok: false,
                            error: "BOOKING_REQUIRED",
                            message: "Valid booking conversation ID is required.",
                        });
                        return;
                    }

                    const [booking, prefs] = await Promise.all([
                        BookingModel.findOne({ bookingId }).lean(),
                        getPlatformPreferences().catch(() => null),
                    ]);

                    if (!booking) {
                        ack?.({
                            ok: false,
                            error: "BOOKING_NOT_FOUND",
                            message: "Booking conversation not found.",
                        });
                        return;
                    }

                    const hours =
                        prefs?.chat?.readOnlyHoursAfterClosure ??
                        DEFAULT_CHAT_READ_ONLY_HOURS_AFTER_CLOSURE;
                    const access = evaluateBookingChatAccess(
                        booking,
                        auth.userId,
                        hours
                    );

                    if (!access.isParticipant || !access.chatEnabled) {
                        ack?.({
                            ok: false,
                            error: access.isParticipant
                                ? "CHAT_NOT_ENABLED"
                                : "FORBIDDEN",
                            message: access.disabledReason,
                        });
                        return;
                    }

                    const roomName = `conv:${conversationId || `CONV-${bookingId}`}`;
                    await socket.join(roomName);
                    ack?.({
                        ok: true,
                        conversationId: conversationId || `CONV-${bookingId}`,
                        isReadOnly: access.isReadOnly,
                        canSend: access.canSend,
                        readOnlyAt: access.readOnlyAt,
                        readOnlyReason: access.readOnlyReason,
                    });
                } catch (err) {
                    ack?.({
                        ok: false,
                        error: "JOIN_FAILED",
                        message:
                            err instanceof Error ? err.message : "Could not join chat.",
                    });
                }
            }
        );

        socket.on(
            "chat:send",
            async (
                payload: { conversationId?: string; bookingId?: string; text?: string },
                ack?: (res: Record<string, unknown>) => void
            ) => {
                try {
                    const conversationId = String(payload?.conversationId || "").trim();
                    const text = String(payload?.text || "").trim();
                    if (!conversationId || !text) {
                        ack?.({
                            ok: false,
                            error: "VALIDATION_ERROR",
                            message: "Conversation and message text are required.",
                        });
                        return;
                    }

                    const msg = await customerService.sendMessage(auth.userId, {
                        conversationId,
                        bookingId: payload?.bookingId,
                        text,
                    });
                    ack?.({ ok: true, message: msg });
                } catch (err: any) {
                    ack?.({
                        ok: false,
                        error: err?.code || "SEND_FAILED",
                        message:
                            err instanceof Error ? err.message : "Could not send message.",
                    });
                }
            }
        );

        socket.on(
            "chat:mark_read",
            async (
                payload: { conversationId?: string },
                ack?: (res: Record<string, unknown>) => void
            ) => {
                try {
                    const conversationId = String(payload?.conversationId || "").trim();
                    if (!conversationId) {
                        ack?.({ ok: false });
                        return;
                    }
                    await customerService.markConversationRead(
                        auth.userId,
                        conversationId
                    );
                    ack?.({ ok: true });
                } catch {
                    ack?.({ ok: false });
                }
            }
        );

        socket.on(
            "support:join",
            async (
                payload: { ticketId?: string },
                ack?: (res: Record<string, unknown>) => void
            ) => {
                try {
                    const ticketId = String(payload?.ticketId || "").trim();
                    if (!ticketId) {
                        ack?.({ ok: false, error: "TICKET_REQUIRED" });
                        return;
                    }
                    const ticket = await SupportTicketModel.findOne({ ticketId }).lean();
                    if (!ticket) {
                        ack?.({ ok: false, error: "TICKET_NOT_FOUND" });
                        return;
                    }
                    if (
                        auth.role !== "admin" &&
                        String(ticket.providerId) !== String(auth.userId)
                    ) {
                        ack?.({ ok: false, error: "FORBIDDEN" });
                        return;
                    }
                    await socket.join(`support:${ticket.ticketId}`);
                    ack?.({ ok: true, ticketId: ticket.ticketId });
                } catch {
                    ack?.({ ok: false, error: "JOIN_FAILED" });
                }
            }
        );

        socket.on("support:leave", (payload: { ticketId?: string }) => {
            const ticketId = String(payload?.ticketId || "").trim();
            if (ticketId) {
                void socket.leave(`support:${ticketId}`);
            }
        });
    });
}
