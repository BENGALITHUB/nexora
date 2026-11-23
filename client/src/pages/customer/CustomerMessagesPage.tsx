import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
    Send,
    Phone,
    CheckCheck,
} from "lucide-react";
import {
    getCustomerMessages,
    sendCustomerMessage,
    type CustomerMessageItem,
} from "../../features/customer/customerApi";

export const CustomerMessagesPage: React.FC = () => {
    const [searchParams] = useSearchParams();
    const queryBookingId = searchParams.get("bookingId") || "BK-8291";

    const [messages, setMessages] = useState<CustomerMessageItem[]>([]);
    const [inputText, setInputText] = useState("");
    const [activeConversation] = useState({
        providerName: "Subrata Karmakar",
        providerRole: "Master Electrician",
        providerPhone: "+91 98321 44589",
        bookingId: queryBookingId,
        conversationId: `CONV-${queryBookingId}`,
    });

    useEffect(() => {
        getCustomerMessages(activeConversation.conversationId).then(setMessages);
    }, [activeConversation.conversationId]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputText.trim()) return;

        const newMsg = await sendCustomerMessage({
            conversationId: activeConversation.conversationId,
            bookingId: activeConversation.bookingId,
            recipientId: "PRV-DIN-7821",
            text: inputText.trim(),
        });

        setMessages((prev) => [...prev, newMsg]);
        setInputText("");
    };

    return (
        <div className="space-y-6 max-w-4xl">
            {/* Header */}
            <div>
                <h2 className="text-xl font-black text-[#101F30] dark:text-[#F8F6F1]">
                    Customer & Provider Messages
                </h2>
                <p className="text-xs text-[#83918D]">
                    Real-time chat with your assigned service professional for booking updates and directions
                </p>
            </div>

            {/* Chat Box Container */}
            <div className="flex flex-col h-[520px] rounded-2xl bg-white dark:bg-[#101F30] border border-[#E9E5DD] dark:border-[#1E344F] shadow-sm overflow-hidden">
                {/* Chat Header Bar */}
                <div className="flex items-center justify-between p-4 border-b border-[#E9E5DD] dark:border-[#1E344F] bg-[#F8F6F1] dark:bg-[#0A1420]">
                    <div className="flex items-center gap-3">
                        <img
                            src="/provider-avatar.jpg"
                            alt={activeConversation.providerName}
                            className="w-10 h-10 rounded-xl object-cover border border-[#C6A56B] bg-[#182C43]"
                        />
                        <div>
                            <h3 className="text-xs font-bold text-[#101F30] dark:text-[#F8F6F1]">
                                {activeConversation.providerName}
                            </h3>
                            <p className="text-[11px] text-[#C6A56B] font-semibold">
                                {activeConversation.providerRole} • Ref: {activeConversation.bookingId}
                            </p>
                        </div>
                    </div>

                    <a
                        href={`tel:${activeConversation.providerPhone}`}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] text-xs font-bold transition-all shadow-sm"
                    >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call</span>
                    </a>
                </div>

                {/* Messages Body */}
                <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar bg-slate-50/50 dark:bg-[#0A1420]/30">
                    <div className="text-center my-2">
                        <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-[#E9E5DD] dark:bg-[#1E344F] text-[#83918D]">
                            Chat initiated for {activeConversation.bookingId} (Dinhata Regional Grid)
                        </span>
                    </div>

                    {messages.map((msg) => {
                        const isMe = msg.senderRole === "customer";
                        return (
                            <div
                                key={msg.id}
                                className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                            >
                                <div
                                    className={`max-w-[75%] p-3.5 rounded-2xl text-xs space-y-1 shadow-sm ${
                                        isMe
                                            ? "bg-[#C6A56B] text-[#0A1420] rounded-br-none font-medium"
                                            : "bg-white dark:bg-[#182C43] text-[#101F30] dark:text-[#F8F6F1] rounded-bl-none border border-[#E9E5DD] dark:border-[#1E344F]"
                                    }`}
                                >
                                    <p className="leading-relaxed">{msg.text}</p>
                                    <div
                                        className={`flex items-center justify-end gap-1 text-[10px] ${
                                            isMe ? "text-[#0A1420]/75" : "text-[#83918D]"
                                        }`}
                                    >
                                        <span>{msg.sentAt}</span>
                                        {isMe && <CheckCheck className="w-3 h-3" />}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Message Input Footer */}
                <form
                    onSubmit={handleSend}
                    className="p-3 border-t border-[#E9E5DD] dark:border-[#1E344F] bg-white dark:bg-[#101F30] flex items-center gap-2"
                >
                    <input
                        type="text"
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        placeholder="Write a message or give landmark instructions…"
                        className="flex-1 px-4 py-2.5 text-xs rounded-xl bg-[#F8F6F1] dark:bg-[#0A1420] border border-[#E9E5DD] dark:border-[#1E344F] text-[#101F30] dark:text-[#F8F6F1] focus:outline-none focus:border-[#C6A56B]"
                    />
                    <button
                        type="submit"
                        className="p-2.5 rounded-xl bg-[#C6A56B] hover:bg-[#E0C797] text-[#0A1420] transition-colors"
                        title="Send Message"
                    >
                        <Send className="w-4 h-4" />
                    </button>
                </form>
            </div>
        </div>
    );
};
