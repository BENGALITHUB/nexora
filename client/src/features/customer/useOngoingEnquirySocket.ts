import { useEffect, useRef } from "react";
import { createChatSocket } from "./chatSocket";

export type OngoingEnquirySocketEventName =
    | "ongoing:proposal-received"
    | "ongoing:proposal-updated"
    | "ongoing:proposal-withdrawn"
    | "ongoing:provider-selected"
    | "ongoing:enquiry-updated"
    | "ongoing:enquiry-expired";

const EVENTS: OngoingEnquirySocketEventName[] = [
    "ongoing:proposal-received",
    "ongoing:proposal-updated",
    "ongoing:proposal-withdrawn",
    "ongoing:provider-selected",
    "ongoing:enquiry-updated",
    "ongoing:enquiry-expired",
];

export function useOngoingEnquirySocket(options: {
    enabled?: boolean;
    onEvent: (event: OngoingEnquirySocketEventName, payload: any) => void;
    onReconnect?: () => void;
}): void {
    const onEventRef = useRef(options.onEvent);
    const onReconnectRef = useRef(options.onReconnect);
    onEventRef.current = options.onEvent;
    onReconnectRef.current = options.onReconnect;

    useEffect(() => {
        if (options.enabled === false) return;
        let hasConnectedOnce = false;
        const socket = createChatSocket();

        const handleConnect = () => {
            if (hasConnectedOnce) {
                onReconnectRef.current?.();
            }
            hasConnectedOnce = true;
        };

        socket.on("connect", handleConnect);
        const handlers = EVENTS.map((evt) => {
            const fn = (payload: any) => onEventRef.current(evt, payload);
            socket.on(evt, fn);
            return { evt, fn };
        });

        return () => {
            socket.off("connect", handleConnect);
            for (const { evt, fn } of handlers) {
                socket.off(evt, fn);
            }
            socket.disconnect();
        };
    }, [options.enabled]);
}
