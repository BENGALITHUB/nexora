import React, { useState, useEffect, useCallback, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    Send,
    Phone,
    CheckCheck,
    MessageSquare,
    AlertCircle,
    RefreshCw,
    Lock,
    Wifi,
    WifiOff,
} from "lucide-react";
import type { Socket } from "socket.io-client";
import {
    getProviderConversations,
    getProviderMessages,
    sendProviderMessage,
    markProviderConversationRead,
    type ProviderConversationItem,
    type ProviderMessageItem,
} from "../../features/provider/providerApi";
import { createChatSocket } from "../../features/customer/chatSocket";

function getInitials(name: string): string {
    return (
        name
            .split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase() || "")
            .join("") || "CU"
    );
}

function formatSentTime(iso: string): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export const ProviderMessagesPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const queryBookingId = searchParams.get("bookingId");

    const [conversations, setConversations] = useState<ProviderConversationItem[]>([]);
    const [selectedBookingId, setSelectedBookingId] = useState<string>(queryBookingId || "");
    const [messages, setMessages] = useState<ProviderMessageItem[]>([]);
    const [inputText, setInputText] = useState("");
    const [loadingConversations, setLoadingConversations] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [socketConnected, setSocketConnected] = useState(false);

    const socketRef = useRef<Socket | null>(null);
    const activeConvRef = useRef<ProviderConversationItem | undefined>(undefined);
    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    const loadConversations = useCallback(async () => {
        setLoadingConversations(true);
        setError(null);
        try {
            const list = await getProviderConversations();
            setConversations(list);
            if (list.length > 0) {
                const matched = queryBookingId
                    ? list.find((c) => c.bookingId === queryBookingId)
                    : undefined;
                const nextId = matched?.bookingId || list[0].bookingId;
                setSelectedBookingId(nextId);
            }
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load conversations."
            );
        } finally {
            setLoadingConversations(false);
        }
    }, [queryBookingId]);

    useEffect(() => {
        void loadConversations();
    }, [loadConversations]);

    const activeConversation =
        conversations.find((c) => c.bookingId === selectedBookingId) || conversations[0];
    activeConvRef.current = activeConversation;

    const loadMessages = useCallback(async (conversationId: string) => {
        setLoadingMessages(true);
        try {
            const list = await getProviderMessages(conversationId);
            setMessages(list);
            setConversations((prev) =>
                prev.map((c) =>
                    c.conversationId === conversationId ? { ...c, unreadCount: 0 } : c
                )
            );
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to load chat history."
            );
        } finally {
            setLoadingMessages(false);
        }
    }, []);

    useEffect(() => {
        if (activeConversation?.conversationId) {
            void loadMessages(activeConversation.conversationId);
        } else {
            setMessages([]);
        }
    }, [activeConversation?.conversationId, loadMessages]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages.length]);

    useEffect(() => {
        const socket = createChatSocket();
        socketRef.current = socket;

        const handleConnect = () => {
            setSocketConnected(true);
            const current = activeConvRef.current;
            if (current?.conversationId) {
                socket.emit("chat:join", {
                    conversationId: current.conversationId,
                    bookingId: current.bookingId,
                });
                void loadMessages(current.conversationId);
            }
        };

        const handleDisconnect = () => {
            setSocketConnected(false);
        };

        const handleIncomingMessage = (msg: ProviderMessageItem) => {
            const current = activeConvRef.current;
            if (current && msg.conversationId === current.conversationId) {
                setMessages((prev) => {
                    if (
                        prev.some(
                            (m) => m.id === msg.id || m.messageId === msg.messageId
                        )
                    ) {
                        return prev;
                    }
                    return [...prev, msg];
                });

                if (msg.senderRole !== "provider") {
                    socket.emit("chat:mark_read", {
                        conversationId: msg.conversationId,
                    });
                    void markProviderConversationRead(msg.conversationId).catch(
                        () => {}
                    );
                }

                setConversations((prev) =>
                    prev.map((c) =>
                        c.conversationId === msg.conversationId
                            ? {
                                  ...c,
                                  lastMessage: msg.text,
                                  lastMessageAt: msg.sentAt,
                                  unreadCount: 0,
                              }
                            : c
                    )
                );
            } else {
                setConversations((prev) =>
                    prev.map((c) =>
                        c.conversationId === msg.conversationId
                            ? {
                                  ...c,
                                  lastMessage: msg.text,
                                  lastMessageAt: msg.sentAt,
                                  unreadCount:
                                      msg.senderRole !== "provider"
                                          ? (c.unreadCount || 0) + 1
                                          : c.unreadCount || 0,
                              }
                            : c
                    )
                );
            }
        };

        const handleReadReceipt = (payload: {
            conversationId: string;
            readerId: string;
        }) => {
            const current = activeConvRef.current;
            if (current && payload.conversationId === current.conversationId) {
                setMessages((prev) =>
                    prev.map((m) =>
                        m.senderRole === "provider" ? { ...m, read: true } : m
                    )
                );
            }
        };

        const handleChatEnded = (payload: {
            conversationId: string;
            reason?: string;
        }) => {
            setConversations((prev) =>
                prev.map((c) =>
                    c.conversationId === payload.conversationId
                        ? {
                              ...c,
                              isReadOnly: true,
                              canSend: false,
                              readOnlyReason:
                                  payload.reason ||
                                  "Chat ended when the provider arrived at the customer's location.",
                          }
                        : c
                )
            );
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("chat:message", handleIncomingMessage);
        socket.on("chat:read", handleReadReceipt);
        socket.on("chat:ended", handleChatEnded);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("chat:message", handleIncomingMessage);
            socket.off("chat:read", handleReadReceipt);
            socket.off("chat:ended", handleChatEnded);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [loadMessages]);

    useEffect(() => {
        const socket = socketRef.current;
        if (socket?.connected && activeConversation?.conversationId) {
            socket.emit("chat:join", {
                conversationId: activeConversation.conversationId,
                bookingId: activeConversation.bookingId,
            });
        }
    }, [activeConversation?.conversationId, activeConversation?.bookingId]);

    const isReadOnly = Boolean(
        activeConversation?.isReadOnly || activeConversation?.canSend === false
    );

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeConversation || !inputText.trim() || sending || isReadOnly) {
            return;
        }

        const textToSend = inputText.trim();
        setSending(true);
        setError(null);
        try {
            const newMsg = await sendProviderMessage({
                conversationId: activeConversation.conversationId,
                bookingId: activeConversation.bookingId,
                text: textToSend,
            });
            setMessages((prev) => {
                if (
                    prev.some(
                        (m) => m.id === newMsg.id || m.messageId === newMsg.messageId
                    )
                ) {
                    return prev;
                }
                return [...prev, newMsg];
            });
            setConversations((prev) =>
                prev.map((c) =>
                    c.conversationId === activeConversation.conversationId
                        ? {
                              ...c,
                              lastMessage: newMsg.text,
                              lastMessageAt: newMsg.sentAt,
                          }
                        : c
                )
            );
            setInputText("");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Failed to send message."
            );
        } finally {
            setSending(false);
        }
    };

    const totalUnread = conversations.reduce(
        (sum, c) => sum + (c.unreadCount || 0),
        0
    );

    return (
        <div className="w-full space-y-6 font-['Manrope',system-ui,sans-serif]">
            <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-5 sm:px-6 shadow-[0_1px_4px_rgba(16,31,48,0.04)] flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl md:text-2xl font-extrabold font-headline text-[#101F30] dark:text-[#F8F6F1] tracking-tight">
                        Customer Messages
                    </h2>
                    <p className="text-xs text-[#576561] dark:text-[#83918D] mt-0.5">
                        Active from booking acceptance until you arrive at the customer's location
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {totalUnread > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                            {totalUnread} Unread
                        </span>
                    )}
                    <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                            socketConnected
                                ? "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0] dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                                : "bg-[#FBF3DC] text-[#9A7120] border-[#E8D9B5] dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30"
                        }`}
                    >
                        {socketConnected ? (
                            <>
                                <Wifi className="w-3 h-3" />
                                <span>Live</span>
                            </>
                        ) : (
                            <>
                                <WifiOff className="w-3 h-3" />
                                <span>Reconnecting…</span>
                            </>
                        )}
                    </span>
                </div>
            </div>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
                    <span className="flex items-center gap-2 font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {error}
                    </span>
                    <button
                        type="button"
                        onClick={() => void loadConversations()}
                        className="inline-flex items-center gap-1 font-bold underline"
                    >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                </div>
            )}

            {loadingConversations ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] text-xs font-bold text-[#83918D]">
                    Loading booking conversations…
                </div>
            ) : !activeConversation ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-[0_1px_4px_rgba(16,31,48,0.04)] space-y-3">
                    <div className="w-11 h-11 mx-auto rounded-xl bg-[#FAF5E8] border border-[#E8D9B5] text-[#9E7F46] flex items-center justify-center">
                        <MessageSquare className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                        No Active Conversations Yet
                    </h3>
                    <p className="text-xs text-[#6E7A76] dark:text-[#83918D] max-w-md mx-auto">
                        Customer chat opens automatically when you accept an incoming service request and closes once you arrive at their location.
                    </p>
                    <Link
                        to="/provider/requests"
                        className="inline-block px-5 py-2.5 rounded-full bg-[#C6A56B] hover:bg-[#B89450] text-[#1C1B18] dark:text-[#F8FAFC] text-xs font-bold"
                    >
                        View Incoming Requests
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {/* Conversations List */}
                    <div className="rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] p-3 space-y-2 max-h-[320px] lg:max-h-[calc(100vh-15rem)] overflow-y-auto shadow-[0_1px_4px_rgba(16,31,48,0.04)]">
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#83918D]">
                            Booking Threads ({conversations.length})
                        </p>
                        {conversations.map((conv) => {
                            const isSelected = conv.bookingId === activeConversation.bookingId;
                            return (
                                <button
                                    key={conv.conversationId}
                                    type="button"
                                    onClick={() => {
                                        setSelectedBookingId(conv.bookingId);
                                        setSearchParams({ bookingId: conv.bookingId });
                                    }}
                                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-2.5 ${
                                        isSelected
                                            ? "bg-[#F7F3EA] dark:bg-[#182C43] border-[#C6A56B]"
                                            : "bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37]/50 border-[#E9E5DD] dark:border-[#1E344F] hover:border-[#C6A56B]/50"
                                    }`}
                                >
                                    {conv.providerPhoto ? (
                                        <img
                                            src={conv.providerPhoto}
                                            alt={conv.providerName}
                                            className="w-9 h-9 rounded-lg object-cover border border-[#C6A56B]/40 shrink-0"
                                        />
                                    ) : (
                                        <div className="w-9 h-9 rounded-lg bg-[#101F30] text-[#9E7F46] dark:text-[#E2B94B] flex items-center justify-center text-xs font-bold shrink-0">
                                            {getInitials(conv.providerName)}
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1] truncate">
                                                {conv.providerName}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {conv.unreadCount > 0 && (
                                                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                                                        {conv.unreadCount}
                                                    </span>
                                                )}
                                                <span className="text-[10px] font-mono text-[#9E7F46] dark:text-[#9E7F46] dark:text-[#E2B94B]">
                                                    {conv.bookingId}
                                                </span>
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-[#6E7A76] dark:text-[#83918D] truncate">
                                            {conv.serviceName}
                                            {conv.isReadOnly ? " · Ended" : ""}
                                        </p>
                                        {conv.lastMessage && (
                                            <p className="text-[10px] text-[#576561] dark:text-[#B3C1BD] truncate mt-0.5">
                                                {conv.lastMessage}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Chat Box Container */}
                    <div className="lg:col-span-2 xl:col-span-3 flex flex-col h-[calc(100vh-15rem)] min-h-[420px] rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-[0_1px_4px_rgba(16,31,48,0.04)] overflow-hidden">
                        <div className="flex items-center justify-between p-4 border-b border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37]">
                            <div className="flex items-center gap-3">
                                {activeConversation.providerPhoto ? (
                                    <img
                                        src={activeConversation.providerPhoto}
                                        alt={activeConversation.providerName}
                                        className="w-10 h-10 rounded-xl object-cover border border-[#C6A56B] bg-[#182C43]"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-xl border border-[#C6A56B] bg-[#101F30] text-[#9E7F46] dark:text-[#E2B94B] flex items-center justify-center text-xs font-bold">
                                        {getInitials(activeConversation.providerName)}
                                    </div>
                                )}
                                <div>
                                    <h3 className="text-xs sm:text-sm font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                        {activeConversation.providerName}
                                    </h3>
                                    <p className="text-[11px] text-[#9E7F46] dark:text-[#9E7F46] dark:text-[#E2B94B] font-semibold">
                                        {activeConversation.providerRole} • Ref:{" "}
                                        {activeConversation.bookingId}
                                    </p>
                                </div>
                            </div>

                            {activeConversation.providerPhone && (
                                <a
                                    href={`tel:${activeConversation.providerPhone}`}
                                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C6A56B] hover:bg-[#B89450] text-[#1C1B18] dark:text-[#F8FAFC] text-xs font-bold transition-all shadow-xs"
                                >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>Call</span>
                                </a>
                            )}
                        </div>

                        <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar bg-[#FAF8F5]/60 dark:bg-[#1C1B18] dark:bg-[#D4AF37]/30">
                            <div className="text-center my-2">
                                <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-[#EFECE4] dark:bg-[#1E344F] text-[#576561] dark:text-[#83918D]">
                                    Booking {activeConversation.bookingId} •{" "}
                                    {activeConversation.serviceName}
                                </span>
                            </div>

                            {loadingMessages ? (
                                <div className="py-12 text-center text-xs text-[#83918D]">
                                    Loading messages…
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="py-12 text-center text-xs text-[#83918D]">
                                    No messages yet. Coordinate arrival or landmarks with the customer below.
                                </div>
                            ) : (
                                messages.map((msg) => {
                                    const isMe = msg.senderRole === "provider";
                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                                        >
                                            <div
                                                className={`max-w-[75%] p-3.5 rounded-2xl text-xs space-y-1 shadow-xs ${
                                                    isMe
                                                        ? "bg-[#C6A56B] text-[#1C1B18] dark:text-[#F8FAFC] rounded-br-none font-medium"
                                                        : "bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] rounded-bl-none border border-[#E9E5DD] dark:border-[#1E344F]"
                                                }`}
                                            >
                                                <p className="leading-relaxed">{msg.text}</p>
                                                <div
                                                    className={`flex items-center justify-end gap-1 text-[10px] ${
                                                        isMe ? "text-[#1C1B18] dark:text-[#F8FAFC]/75" : "text-[#83918D]"
                                                    }`}
                                                >
                                                    <span>{formatSentTime(msg.sentAt)}</span>
                                                    {isMe && (
                                                        <CheckCheck
                                                            className={`w-3 h-3 ${
                                                                msg.read ? "text-blue-700" : ""
                                                            }`}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {isReadOnly ? (
                            <div className="p-3.5 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-[#FAF5E8] dark:bg-amber-950/30 text-[#8B6A24] dark:text-amber-200 text-xs flex items-center gap-2">
                                <Lock className="w-4 h-4 shrink-0" />
                                <span>
                                    {activeConversation.readOnlyReason ||
                                        "Chat ended when the provider arrived at the customer's location."}
                                </span>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSend}
                                className="p-3 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] flex items-center gap-2"
                            >
                                <input
                                    type="text"
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Message customer about arrival or directions…"
                                    className="flex-1 px-4 py-2.5 text-xs rounded-xl bg-[#FAF8F5] dark:bg-[#1C1B18] dark:bg-[#D4AF37] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                                />
                                <button
                                    type="submit"
                                    disabled={sending || !inputText.trim()}
                                    className="p-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#B89450] disabled:opacity-50 text-[#1C1B18] dark:text-[#F8FAFC] transition-colors"
                                    title="Send Message"
                                >
                                    <Send className="w-4 h-4" />
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
