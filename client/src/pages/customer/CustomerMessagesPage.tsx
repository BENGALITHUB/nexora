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
                    <h2 className="text-2xl font-extrabold tracking-tight text-[#1C1B18] dark:text-[#F8FAFC]">
                        Customer & Provider Messages
                    </h2>
                    <p className="text-xs text-[#6B675E] dark:text-[#94A3B8] mt-0.5">
                        Realtime text chat with your assigned service professional after booking acceptance
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {totalUnread > 0 && (
                        <span
                            className="px-2.5 py-1 rounded-full bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] text-[11px] font-bold"
                            data-testid="total-unread-badge"
                        >
                            {totalUnread} Unread
                        </span>
                    )}
                    <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
                            socketConnected
                                ? "bg-[#E6F4EC] dark:bg-[#1B2434] text-[#16A34A] dark:text-[#E2B94B] border-[#CBEAD7] dark:border-[#D4AF37]/30"
                                : "bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border-[#EDE0C2] dark:border-[#D4AF37]/30"
                        }`}
                        data-testid="socket-status-badge"
                    >
                        {socketConnected ? (
                            <>
                                <span className="w-2 h-2 rounded-full bg-[#16A34A] dark:bg-[#E2B94B]" />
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
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] text-xs font-bold text-[#8C877E]">
                    Loading booking conversations…
                </div>
            ) : !activeConversation ? (
                <div className="p-12 text-center rounded-[20px] bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] space-y-3">
                    <MessageSquare className="w-10 h-10 mx-auto text-[#9E7F46]" />
                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                        No Active Conversations Yet
                    </h3>
                    <p className="text-xs text-[#8C877E] max-w-md mx-auto">
                        Chat threads open automatically once a service professional accepts your booking (<code>PROVIDER_ACCEPTED</code>).
                    </p>
                    <Link
                        to="/customer/requests"
                        className="inline-block px-5 py-2.5 rounded-xl bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition"
                    >
                        Request a Service
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {/* Conversations List */}
                    <div className="rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] p-3.5 space-y-2.5 max-h-[320px] lg:max-h-[calc(100vh-15rem)] overflow-y-auto">
                        <p className="px-1.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[#8C877E] dark:text-[#64748B]">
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
                                            ? "bg-[#FAF1DA] dark:bg-[#1C273A] border-[#B89A56] dark:border-[#D4AF37]/60 shadow-2xs"
                                            : "bg-[#FAF8F4]/70 dark:bg-[#0F1622] border-[#EAE6DC] dark:border-[#1E293B] hover:border-[#B89A56]/50 dark:hover:border-[#D4AF37]/35"
                                    }`}
                                >
                                    {conv.providerPhoto ? (
                                        <img
                                            src={conv.providerPhoto}
                                            alt={conv.providerName}
                                            className="w-9 h-9 rounded-full object-cover border border-[#EAE6DC] dark:border-[#243044] shrink-0"
                                        />
                                    ) : (
                                        <div className="w-9 h-9 rounded-full bg-[#1C1B18] dark:bg-[#151E2E] border border-[#EAE6DC] dark:border-[#D4AF37]/30 text-white dark:text-[#E2B94B] flex items-center justify-center text-xs font-extrabold shrink-0">
                                            {getInitials(conv.providerName)}
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1.5">
                                            <span className="text-xs font-bold text-[#1C1B18] dark:text-[#F8FAFC] truncate">
                                                {conv.providerName}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {conv.unreadCount > 0 && (
                                                    <span
                                                        className="px-1.5 py-0.5 rounded-full bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] text-[10px] font-bold"
                                                        data-testid={`unread-count-${conv.bookingId}`}
                                                    >
                                                        {conv.unreadCount}
                                                    </span>
                                                )}
                                                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#FAF1DA] dark:bg-[#D4AF37]/15 text-[#9E7F46] dark:text-[#E2B94B] border border-[#EDE0C2] dark:border-[#D4AF37]/30">
                                                    {conv.bookingId}
                                                </span>
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-[#6B675E] dark:text-[#94A3B8] truncate mt-0.5">
                                            {conv.serviceName}
                                        </p>
                                        {conv.isReadOnly && (
                                            <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F2EFE9] dark:bg-[#1C273A] text-[#6B675E] dark:text-[#94A3B8] border border-[#EAE6DC] dark:border-[#243044]">
                                                Read-Only
                                            </span>
                                        )}
                                        {conv.lastMessage && (
                                            <p className="text-[10px] text-[#6B675E] dark:text-[#94A3B8] truncate mt-1">
                                                {conv.lastMessage}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Chat Box Container */}
                    <div className="lg:col-span-2 xl:col-span-3 flex flex-col h-[calc(100vh-15rem)] min-h-[420px] rounded-2xl bg-white dark:bg-[#131B29] border border-[#EAE6DC] dark:border-[#1E293B] shadow-[0_2px_10px_-3px_rgba(28,27,24,0.06)] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.55)] overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EAE6DC] dark:border-[#1E293B] bg-[#FAF8F4] dark:bg-[#162032]">
                            <div className="flex items-center gap-3">
                                <div className="relative shrink-0">
                                    {activeConversation.providerPhoto ? (
                                        <img
                                            src={activeConversation.providerPhoto}
                                            alt={activeConversation.providerName}
                                            className="w-10 h-10 rounded-full object-cover border border-[#EAE6DC] dark:border-[#243044] bg-[#1C1B18]"
                                        />
                                    ) : (
                                        <div className="w-10 h-10 rounded-full bg-[#1C1B18] dark:bg-[#151E2E] border border-[#EAE6DC] dark:border-[#D4AF37]/30 text-white dark:text-[#E2B94B] flex items-center justify-center text-xs font-extrabold">
                                            {getInitials(activeConversation.providerName)}
                                        </div>
                                    )}
                                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#10B981] ring-2 ring-[#FAF8F4] dark:ring-[#162032]" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[#1C1B18] dark:text-[#F8FAFC]">
                                        {activeConversation.providerName}
                                    </h3>
                                    <p className="text-[11px] text-[#9E7F46] dark:text-[#E2B94B] font-semibold">
                                        {activeConversation.providerRole} • Ref:{" "}
                                        {activeConversation.bookingId}
                                    </p>
                                </div>
                            </div>

                            {activeConversation.providerPhone && (
                                <a
                                    href={`tel:${activeConversation.providerPhone}`}
                                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1C1B18] hover:bg-[#2E2C27] text-white dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] dark:text-[#0B111A] text-xs font-bold transition-all shadow-xs"
                                >
                                    <Phone className="w-3.5 h-3.5" />
                                    <span>Call</span>
                                </a>
                            )}
                        </div>

                        <div className="flex-1 p-5 overflow-y-auto flex flex-col space-y-3 custom-scrollbar bg-[#FAF8F4]/60 dark:bg-[#0B111A]">
                            <div className="text-center my-1">
                                <span className="inline-block px-3.5 py-1 rounded-full text-[11px] font-semibold bg-[#F2EFE9] dark:bg-[#162032] border border-[#EAE6DC] dark:border-[#243044] text-[#6B675E] dark:text-[#94A3B8]">
                                    Booking {activeConversation.bookingId} •{" "}
                                    {activeConversation.serviceName}
                                </span>
                            </div>

                            {loadingMessages ? (
                                <div className="flex-1 flex items-center justify-center text-xs text-[#8C877E]">
                                    Loading messages…
                                </div>
                            ) : messages.length === 0 ? (
                                <div className="flex-1 flex items-center justify-center text-center text-xs text-[#8C877E] dark:text-[#94A3B8]">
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
                                                        ? "bg-[#1C1B18] text-white dark:bg-[#D4AF37] dark:text-[#0B111A] rounded-br-none font-medium"
                                                        : "bg-white dark:bg-[#1C273A] text-[#1C1B18] dark:text-[#F8FAFC] rounded-bl-none border border-[#EAE6DC] dark:border-[#243044]"
                                                }`}
                                            >
                                                <p className="leading-relaxed">{msg.text}</p>
                                                <div
                                                    className={`flex items-center justify-end gap-1 text-[10px] ${
                                                        isMe ? "text-[#E0C797] dark:text-[#0B111A]/75" : "text-[#8C877E] dark:text-[#94A3B8]"
                                                    }`}
                                                >
                                                    <span>{formatDisplayDateTime(msg.sentAt)}</span>
                                                    {isMe && (
                                                        <CheckCheck
                                                            className={`w-3 h-3 ${
                                                                msg.read ? "text-[#E2B94B] dark:text-[#0B111A]" : ""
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
                                className="p-3.5 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2"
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
                                className="p-3.5 border-t border-[#EAE6DC] dark:border-[#1E293B] bg-white dark:bg-[#131B29] flex items-center gap-2.5"
                            >
                                <input
                                    type="text"
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Write a message or give landmark instructions…"
                                    className="flex-1 px-4 py-2.5 text-xs rounded-full bg-[#FAF8F4] dark:bg-[#0B111A] border border-[#EAE6DC] dark:border-[#1E293B] text-[#1C1B18] dark:text-[#F8FAFC] placeholder-[#8C877E] dark:placeholder-[#64748B] focus:outline-none focus:border-[#B89A56] dark:focus:border-[#D4AF37]"
                                />
                                <button
                                    type="submit"
                                    disabled={sending || !inputText.trim()}
                                    className="w-10 h-10 flex items-center justify-center rounded-full bg-[#1C1B18] hover:bg-[#2E2C27] dark:bg-[#D4AF37] dark:hover:bg-[#E2B94B] disabled:opacity-50 text-white dark:text-[#0B111A] transition-colors shrink-0 shadow-xs"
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
