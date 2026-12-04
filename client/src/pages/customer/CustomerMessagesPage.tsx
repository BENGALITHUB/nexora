import React, { useState, useEffect, useCallback, useRef } from "react";
import { PortalHeaderBanner } from "../../components/common/PortalHeaderBanner";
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
    getCustomerConversations,
    getCustomerMessages,
    sendCustomerMessage,
    markCustomerConversationRead,
    getInitials,
    formatDisplayDateTime,
    type CustomerConversationItem,
    type CustomerMessageItem,
} from "../../features/customer/customerApi";
import { createChatSocket } from "../../features/customer/chatSocket";

export const CustomerMessagesPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const queryBookingId = searchParams.get("bookingId");

    const [conversations, setConversations] = useState<CustomerConversationItem[]>([]);
    const [selectedBookingId, setSelectedBookingId] = useState<string>(queryBookingId || "");
    const [messages, setMessages] = useState<CustomerMessageItem[]>([]);
    const [inputText, setInputText] = useState("");
    const [loadingConversations, setLoadingConversations] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [socketConnected, setSocketConnected] = useState(false);

    const socketRef = useRef<Socket | null>(null);
    const activeConvRef = useRef<CustomerConversationItem | undefined>(undefined);
    const messagesEndRef = useRef<HTMLDivElement | null>(null);

    const loadConversations = useCallback(async () => {
        setLoadingConversations(true);
        setError(null);
        try {
            const list = await getCustomerConversations();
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
            const list = await getCustomerMessages(conversationId);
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

    // Realtime Socket.IO connection with reconnect room re-join & message sync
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

        const handleIncomingMessage = (msg: CustomerMessageItem) => {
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

                if (msg.senderRole !== "customer") {
                    socket.emit("chat:mark_read", {
                        conversationId: msg.conversationId,
                    });
                    void markCustomerConversationRead(msg.conversationId).catch(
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
                                      msg.senderRole !== "customer"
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
                        m.senderRole === "customer" ? { ...m, read: true } : m
                    )
                );
            }
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("chat:message", handleIncomingMessage);
        socket.on("chat:read", handleReadReceipt);

        return () => {
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);
            socket.off("chat:message", handleIncomingMessage);
            socket.off("chat:read", handleReadReceipt);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [loadMessages]);

    // Join conversation room whenever selected thread changes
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
            const newMsg = await sendCustomerMessage({
                conversationId: activeConversation.conversationId,
                bookingId: activeConversation.bookingId,
                recipientId: activeConversation.providerId,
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
        <div className="w-full space-y-6">
            <PortalHeaderBanner>
                <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#14231C] dark:text-[#F8FAFC]">
                        Customer & Provider Messages
                    </h2>
                    <p className="text-xs text-[#64706A] dark:text-[#94A3B8] mt-0.5">
                        Realtime text chat with your assigned service professional after booking acceptance
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {totalUnread > 0 && (
                        <span
                            className="px-2.5 py-1 rounded-full bg-[#E06236] text-white text-[11px] font-bold"
                            data-testid="total-unread-badge"
                        >
                            {totalUnread} Unread
                        </span>
                    )}
                    <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                            socketConnected
                                ? "bg-[#EDF3EF] dark:bg-[#1B2434] text-[#183E2C] dark:text-[#E2B94B]"
                                : "bg-[#FDF1EC] dark:bg-[#D4AF37]/15 text-[#D6582D] dark:text-[#E2B94B]"
                        }`}
                        data-testid="socket-status-badge"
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
            </PortalHeaderBanner>

            {error && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs">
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
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] text-xs font-bold text-[#7A857F]">
                    Loading booking conversations…
                </div>
            ) : !activeConversation ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] space-y-3">
                    <MessageSquare className="w-10 h-10 mx-auto text-[#E06236]" />
                    <h3 className="text-sm font-bold text-[#14231C] dark:text-[#F8FAFC]">
                        No Active Conversations Yet
                    </h3>
                    <p className="text-xs text-[#7A857F] max-w-md mx-auto">
                        Chat threads open automatically once a service professional accepts your booking (<code>PROVIDER_ACCEPTED</code>).
                    </p>
                    <Link
                        to="/customer/requests"
                        className="inline-block px-5 py-2.5 rounded-xl bg-[#E06236] hover:bg-[#CA5329] text-white text-xs font-bold transition"
                    >
                        Request a Service
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {/* Conversations List */}
                    <div className="rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] p-3 space-y-2 max-h-[320px] lg:max-h-[calc(100vh-15rem)] overflow-y-auto">
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#7A857F]">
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
                                            ? "bg-[#FDF1EC] dark:bg-[#D4AF37]/15 border-[#E06236]"
                                            : "bg-[#FAF9F5]/70 dark:bg-[#0B111A]/70 border-[#E7E5DE] dark:border-[#1E293B] hover:border-[#E06236]/50"
                                    }`}
                                >
                                    {conv.providerPhoto ? (
                                        <img
                                            src={conv.providerPhoto}
                                            alt={conv.providerName}
                                            className="w-9 h-9 rounded-lg object-cover border border-[#24523C] shrink-0"
                                        />
                                    ) : (
                                        <div className="w-9 h-9 rounded-lg bg-[#113122] text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                                            {getInitials(conv.providerName)}
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="text-xs font-bold text-[#14231C] dark:text-[#F8FAFC] truncate">
                                                {conv.providerName}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {conv.unreadCount > 0 && (
                                                    <span
                                                        className="px-1.5 py-0.5 rounded-full bg-[#E06236] text-white text-[10px] font-bold"
                                                        data-testid={`unread-count-${conv.bookingId}`}
                                                    >
                                                        {conv.unreadCount}
                                                    </span>
                                                )}
                                                <span className="text-[10px] font-mono text-[#D6582D] dark:text-[#E2B94B]">
                                                    {conv.bookingId}
                                                </span>
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-[#7A857F] truncate">
                                            {conv.serviceName}
                                            {conv.isReadOnly ? " · Read-Only" : ""}
                                        </p>
                                        {conv.lastMessage && (
                                            <p className="text-[10px] text-[#5F6D66] dark:text-[#94A3B8] truncate mt-0.5">
                                                {conv.lastMessage}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Chat Box Container */}
                    <div className="lg:col-span-2 xl:col-span-3 flex flex-col h-[calc(100vh-15rem)] min-h-[420px] rounded-[20px] bg-white dark:bg-[#131B29] border border-[#E7E5DE] dark:border-[#1E293B] shadow-[0_2px_8px_rgba(17,49,34,0.03)] overflow-hidden">
                        <div className="flex items-center justify-between p-4 border-b border-[#E7E5DE] dark:border-[#1E293B] bg-[#FAF9F5] dark:bg-[#0B111A]">
                            <div className="flex items-center gap-3">
                                {activeConversation.providerPhoto ? (
                                    <img
                                        src={activeConversation.providerPhoto}
                                        alt={activeConversation.providerName}
                                        className="w-10 h-10 rounded-xl object-cover border border-[#24523C] bg-[#113122]"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-xl bg-[#113122] text-white flex items-center justify-center text-xs font-extrabold">
                                        {getInitials(activeConversation.providerName)}
                                    </div>
                                )}
                                <div>
                                    <h3 className="text-xs font-bold text-[#14231C] dark:text-[#F8FAFC]">
                                        {activeConversation.providerName}
                                    </h3>
                                    <p className="text-[11px] text-[#D6582D] dark:text-[#E2B94B] font-semibold">
                                        {activeConversation.providerRole} • Ref:{" "}
                                        {activeConversation.bookingId}
                                    </p>
                                </div>
                            </div>

                            {activeConversation.providerPhone && (
                                <a
                                    href={`tel:${activeConversation.providerPhone}`}
                                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E06236] hover:bg-[#CA5329] text-white text-xs font-bold transition-all shadow-xs"
                                >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>Call</span>
                                </a>
                            )}
                        </div>

                        <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar bg-[#FAF9F5]/60 dark:bg-[#0B111A]/50">
                            <div className="text-center my-2">
                                <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-[#F4F3EF] dark:bg-[#1C273A] text-[#5F6D66] dark:text-[#94A3B8]">
                                    Booking {activeConversation.bookingId} •{" "}
                                    {activeConversation.serviceName}
                                </span>
                            </div>

                            {loadingMessages ? (
                                <div className="py-12 text-center text-xs text-[#7A857F]">
                                    Loading messages…
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="py-12 text-center text-xs text-[#7A857F]">
                                    No messages yet. Say hello or share landmark instructions below.
                                </div>
                            ) : (
                                messages.map((msg) => {
                                    const isMe = msg.senderRole === "customer";
                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                                        >
                                            <div
                                                className={`max-w-[75%] p-3.5 rounded-2xl text-xs space-y-1 shadow-xs ${
                                                    isMe
                                                        ? "bg-[#113122] text-white rounded-br-none font-medium"
                                                        : "bg-white dark:bg-[#1C273A] text-[#14231C] dark:text-[#F8FAFC] rounded-bl-none border border-[#E7E5DE] dark:border-[#243044]"
                                                }`}
                                            >
                                                <p className="leading-relaxed">{msg.text}</p>
                                                <div
                                                    className={`flex items-center justify-end gap-1 text-[10px] ${
                                                        isMe ? "text-[#AFC0B7]" : "text-[#7A857F]"
                                                    }`}
                                                >
                                                    <span>{formatDisplayDateTime(msg.sentAt)}</span>
                                                    {isMe && (
                                                        <CheckCheck
                                                            className={`w-3 h-3 ${
                                                                msg.read ? "text-[#EA815A]" : ""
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
                            <div
                                className="p-3.5 border-t border-[#E7E5DE] dark:border-[#1E293B] bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2"
                                data-testid="chat-readonly-banner"
                            >
                                <Lock className="w-4 h-4 shrink-0" />
                                <span>
                                    {activeConversation.readOnlyReason ||
                                        "Chat is read-only because the post-booking messaging window has closed."}
                                </span>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSend}
                                className="p-3 border-t border-[#E7E5DE] dark:border-[#1E293B] bg-white dark:bg-[#131B29] flex items-center gap-2"
                            >
                                <input
                                    type="text"
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Write a message or give landmark instructions…"
                                    className="flex-1 px-4 py-2.5 text-xs rounded-full bg-[#FAF9F5] dark:bg-[#0B111A] border border-[#E5E3DC] dark:border-[#1E293B] text-[#14231C] dark:text-[#F8FAFC] focus:outline-none focus:border-[#E06236]"
                                />
                                <button
                                    type="submit"
                                    disabled={sending || !inputText.trim()}
                                    className="p-2.5 rounded-full bg-[#E06236] hover:bg-[#CA5329] disabled:opacity-50 text-white transition-colors"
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
