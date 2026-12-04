import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertCircle,
    Loader2,
    Lock,
    MessageSquare,
    RefreshCw,
    Send,
    Wifi,
    WifiOff,
} from "lucide-react";
import type { Socket } from "socket.io-client";
import { createChatSocket } from "../../features/customer/chatSocket";
import {
    TicketAttachmentPicker,
    TicketAttachmentsList,
    type SupportAttachment,
} from "./TicketAttachmentPicker";

export type SupportTicketMessageItem = {
    id: string;
    messageId: string;
    ticketId: string;
    senderId: string;
    senderRole: "customer" | "provider" | "admin";
    senderName: string;
    text: string;
    attachments: SupportAttachment[];
    sentAt: string;
};

type TicketSupportChatBoxProps = {
    ticketId: string;
    ticketStatus: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
    viewerRole: "customer" | "provider" | "admin";
    fetchMessages: (ticketId: string) => Promise<SupportTicketMessageItem[]>;
    sendMessage: (
        ticketId: string,
        text: string,
        attachments: File[]
    ) => Promise<SupportTicketMessageItem>;
    onStatusUpdate?: (status: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED") => void;
};

function formatMessageTime(iso: string): string {
    if (!iso) return "";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return "";
    return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    }).format(parsed);
}

export const TicketSupportChatBox: React.FC<TicketSupportChatBoxProps> = ({
    ticketId,
    ticketStatus,
    viewerRole,
    fetchMessages,
    sendMessage,
    onStatusUpdate,
}) => {
    const [messages, setMessages] = useState<SupportTicketMessageItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [text, setText] = useState("");
    const [attachments, setAttachments] = useState<File[]>([]);
    const [sending, setSending] = useState(false);
    const [socketConnected, setSocketConnected] = useState(false);
    const [liveStatus, setLiveStatus] = useState(ticketStatus);

    const threadRef = useRef<HTMLDivElement | null>(null);
    const socketRef = useRef<Socket | null>(null);

    useEffect(() => {
        setLiveStatus(ticketStatus);
    }, [ticketStatus]);

    const loadHistory = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const list = await fetchMessages(ticketId);
            setMessages(list);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load ticket conversation."
            );
        } finally {
            setLoading(false);
        }
    }, [fetchMessages, ticketId]);

    useEffect(() => {
        setMessages([]);
        setText("");
        setAttachments([]);
        void loadHistory();
    }, [loadHistory]);

    useEffect(() => {
        if (threadRef.current) {
            threadRef.current.scrollTop = threadRef.current.scrollHeight;
        }
    }, [messages.length]);

    useEffect(() => {
        let socket: Socket | null = null;
        try {
            socket = createChatSocket(viewerRole === "admin" ? "admin" : "public");
            socketRef.current = socket;
        } catch {
            return;
        }

        const joinRoom = () => {
            setSocketConnected(true);
            socket?.emit("support:join", { ticketId });
        };

        const handleDisconnect = () => {
            setSocketConnected(false);
        };

        const handleIncomingMessage = (msg: SupportTicketMessageItem) => {
            if (!msg || msg.ticketId !== ticketId) return;
            setMessages((prev) =>
                prev.some((existing) => existing.messageId === msg.messageId)
                    ? prev
                    : [...prev, msg]
            );
        };

        const handleTicketUpdated = (payload: {
            ticketId?: string;
            status?: "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "REJECTED";
        }) => {
            if (payload?.ticketId !== ticketId || !payload.status) return;
            setLiveStatus(payload.status);
            onStatusUpdate?.(payload.status);
        };

        socket.on("connect", joinRoom);
        socket.on("disconnect", handleDisconnect);
        socket.on("support:message", handleIncomingMessage);
        socket.on("support:ticket_updated", handleTicketUpdated);

        if (socket.connected) {
            joinRoom();
        }

        return () => {
            socket?.emit("support:leave", { ticketId });
            socket?.off("connect", joinRoom);
            socket?.off("disconnect", handleDisconnect);
            socket?.off("support:message", handleIncomingMessage);
            socket?.off("support:ticket_updated", handleTicketUpdated);
            socket?.disconnect();
            socketRef.current = null;
        };
    }, [onStatusUpdate, ticketId, viewerRole]);

    const isClosed = liveStatus === "RESOLVED" || liveStatus === "REJECTED";

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isClosed || sending) return;
        const trimmed = text.trim();
        if (!trimmed && attachments.length === 0) return;

        setSending(true);
        setError(null);
        try {
            const created = await sendMessage(ticketId, trimmed, attachments);
            setMessages((prev) =>
                prev.some((existing) => existing.messageId === created.messageId)
                    ? prev
                    : [...prev, created]
            );
            setText("");
            setAttachments([]);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Could not send support message."
            );
        } finally {
            setSending(false);
        }
    };

    const counterpartLabel =
        viewerRole === "admin" ? "Complainant" : "NEXORA Platform Support";

    return (
        <div
            className="rounded-xl border border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#0A1420] overflow-hidden"
            data-testid={`ticket-chatbox-${ticketId}`}
        >
            {/* Chat Header */}
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#F8F6F1] dark:bg-[#101F30] border-b border-[#E9E5DD] dark:border-[#1E344F]">
                <div className="flex items-center gap-2 min-w-0">
                    <MessageSquare className="w-4 h-4 text-[#C6A56B] shrink-0" />
                    <div className="truncate">
                        <span className="text-xs font-extrabold text-[#101F30] dark:text-[#F8F6F1]">
                            Ticket #{ticketId} Support Chat
                        </span>
                        <span className="ml-2 text-[10px] font-semibold text-[#83918D]">
                            with {counterpartLabel}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            socketConnected
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "bg-[#E9E5DD]/70 dark:bg-[#182C43] text-[#83918D]"
                        }`}
                    >
                        {socketConnected ? (
                            <Wifi className="w-3 h-3" />
                        ) : (
                            <WifiOff className="w-3 h-3" />
                        )}
                        {socketConnected ? "Live" : "Sync"}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadHistory()}
                        aria-label={`Refresh chat for ${ticketId}`}
                        className="p-1 rounded-lg text-[#83918D] hover:text-[#101F30] dark:hover:text-[#F8F6F1] transition"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Messages Thread */}
            <div
                ref={threadRef}
                className="max-h-72 min-h-[11rem] overflow-y-auto p-3.5 space-y-3 bg-[#FAF8F5]/60 dark:bg-[#0A1420]"
            >
                {loading ? (
                    <div className="flex items-center justify-center py-8 gap-2 text-xs text-[#83918D]">
                        <Loader2 className="w-4 h-4 animate-spin text-[#C6A56B]" />
                        <span>Loading conversation…</span>
                    </div>
                ) : messages.length === 0 ? (
                    <div className="text-center py-8 text-xs text-[#83918D]">
                        No messages yet for ticket <strong>#{ticketId}</strong>. Start the conversation below.
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMine =
                            viewerRole === "admin"
                                ? msg.senderRole === "admin"
                                : msg.senderRole !== "admin";
                        return (
                            <div
                                key={msg.messageId || msg.id}
                                className={`flex flex-col ${
                                    isMine ? "items-end" : "items-start"
                                }`}
                            >
                                <div className="flex items-center gap-1.5 mb-1 text-[10px] font-bold text-[#83918D]">
                                    <span>
                                        {msg.senderRole === "admin"
                                            ? `${msg.senderName} (Support Admin)`
                                            : msg.senderName}
                                    </span>
                                    <span>·</span>
                                    <span>{formatMessageTime(msg.sentAt)}</span>
                                </div>

                                <div
                                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs space-y-2 ${
                                        isMine
                                            ? "bg-[#101F30] text-[#F8F6F1] dark:bg-[#C6A56B] dark:text-[#101F30] rounded-br-sm"
                                            : "bg-white dark:bg-[#101F30] text-[#101F30] dark:text-[#F8F6F1] border border-[#E9E5DD] dark:border-[#1E344F] rounded-bl-sm"
                                    }`}
                                >
                                    {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                                    {msg.attachments && msg.attachments.length > 0 && (
                                        <TicketAttachmentsList attachments={msg.attachments} />
                                    )}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {error && (
                <div
                    className="mx-3.5 mb-2 flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                    role="alert"
                >
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Composer */}
            {isClosed ? (
                <div className="flex items-center gap-2 px-4 py-3 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#101F30] text-xs font-semibold text-[#83918D]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                        Ticket #{ticketId} is {liveStatus.toLowerCase()}. Support chat is read-only.
                    </span>
                </div>
            ) : (
                <form
                    onSubmit={handleSend}
                    className="p-3 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] space-y-2.5"
                >
                    <div className="flex items-center gap-2">
                        <input
                            type="text"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder={`Message ${counterpartLabel} about #${ticketId}…`}
                            aria-label={`Support chat message for ${ticketId}`}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-semibold text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                        />
                        <button
                            type="submit"
                            disabled={sending || (!text.trim() && attachments.length === 0)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#101F30] text-xs font-black transition disabled:opacity-50"
                        >
                            {sending ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Send className="w-3.5 h-3.5" />
                            )}
                            <span>Send</span>
                        </button>
                    </div>
                    <TicketAttachmentPicker
                        id={`chat-attach-${ticketId}`}
                        files={attachments}
                        onChange={setAttachments}
                        compact
                    />
                </form>
            )}
        </div>
    );
};
