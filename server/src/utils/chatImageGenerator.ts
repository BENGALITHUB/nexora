import { Resvg } from "@resvg/resvg-js";

export interface ChatTranscriptMessage {
    senderRole: "customer" | "provider" | "admin";
    senderName: string;
    text: string;
    sentAt: Date | string;
}

export interface ChatTranscriptInput {
    bookingId: string;
    serviceName: string;
    customerName: string;
    providerName: string;
    arrivedAt: Date;
    messages: ChatTranscriptMessage[];
}

function escapeXml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function wrapText(text: string, maxChars: number): string[] {
    const clean = text.replace(/\r?\n/g, " ").trim() || "(empty)";
    const words = clean.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
        if (!current) {
            if (word.length <= maxChars) {
                current = word;
            } else {
                for (let i = 0; i < word.length; i += maxChars) {
                    lines.push(word.slice(i, i + maxChars));
                }
            }
        } else if (current.length + 1 + word.length <= maxChars) {
            current += " " + word;
        } else {
            lines.push(current);
            if (word.length <= maxChars) {
                current = word;
            } else {
                current = "";
                for (let i = 0; i < word.length; i += maxChars) {
                    const chunk = word.slice(i, i + maxChars);
                    if (chunk.length === maxChars) lines.push(chunk);
                    else current = chunk;
                }
            }
        }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [" "];
}

function formatTimestamp(ts: Date | string): string {
    const d = ts instanceof Date ? ts : new Date(ts);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

const FONT_FAMILY = "'Segoe UI', 'Inter', 'Helvetica Neue', Arial, sans-serif";

/**
 * Generates a crisp PNG image of the full customer-provider chat transcript
 * using SVG + Resvg with system sans-serif typography.
 */
export function generateChatTranscriptPng(input: ChatTranscriptInput): {
    buffer: Buffer;
    width: number;
    height: number;
} {
    const width = 920;
    const paddingX = 36;
    const headerHeight = 132;
    const footerHeight = 46;
    const bubbleMaxWidth = 560;
    const bubblePadX = 18;
    const bubblePadY = 14;
    const metaLineHeight = 20;
    const bodyLineHeight = 22;
    const maxBodyChars = 62;

    const prepared = input.messages.map((msg) => {
        const lines = wrapText(msg.text || "", maxBodyChars);
        const boxHeight = bubblePadY * 2 + metaLineHeight + 6 + lines.length * bodyLineHeight;
        return { msg, lines, boxHeight };
    });

    const contentHeight =
        prepared.length === 0
            ? 84
            : prepared.reduce((acc, item) => acc + item.boxHeight + 16, 0);

    const height = Math.max(320, headerHeight + 28 + contentHeight + footerHeight);

    const headerService =
        input.serviceName.length > 44
            ? `${input.serviceName.slice(0, 41)}...`
            : input.serviceName;

    const svgParts: string[] = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
        `<rect width="${width}" height="${height}" fill="#FAF7F0"/>`,
        // Header
        `<rect x="0" y="0" width="${width}" height="${headerHeight}" fill="#0F172A"/>`,
        `<rect x="0" y="${headerHeight - 4}" width="${width}" height="4" fill="#D4AF37"/>`,
        `<text x="${paddingX}" y="38" fill="#D4AF37" font-family="${FONT_FAMILY}" font-size="18" font-weight="700" letter-spacing="0.8">NEXORA VERIFIED CHAT PROOF</text>`,
        `<text x="${paddingX}" y="66" fill="#F8FAFC" font-family="${FONT_FAMILY}" font-size="14" font-weight="600">Booking: ${escapeXml(input.bookingId)}   |   Service: ${escapeXml(headerService)}</text>`,
        `<text x="${paddingX}" y="90" fill="#CBD5E1" font-family="${FONT_FAMILY}" font-size="13" font-weight="500">Customer: ${escapeXml(input.customerName)}   ↔   Provider: ${escapeXml(input.providerName)}</text>`,
        `<text x="${paddingX}" y="114" fill="#94A3B8" font-family="${FONT_FAMILY}" font-size="12" font-weight="400">Arrived: ${escapeXml(formatTimestamp(input.arrivedAt))}   |   Total Messages: ${input.messages.length}</text>`,
    ];

    let y = headerHeight + 26;

    if (prepared.length === 0) {
        svgParts.push(
            `<rect x="${paddingX}" y="${y}" width="${width - paddingX * 2}" height="56" rx="10" fill="#FFFFFF" stroke="#E5DEC9" stroke-width="1"/>`,
            `<text x="${paddingX + 20}" y="${y + 33}" fill="#64748B" font-family="${FONT_FAMILY}" font-size="14" font-weight="500">No messages were exchanged between booking acceptance and arrival.</text>`
        );
    } else {
        for (const item of prepared) {
            const isCustomer = item.msg.senderRole === "customer";
            const bubbleX = isCustomer ? width - paddingX - bubbleMaxWidth : paddingX;
            const bubbleBg = isCustomer ? "#FEF7E6" : "#FFFFFF";
            const bubbleBorder = isCustomer ? "#E2C98A" : "#E5DEC9";
            const roleTag = item.msg.senderRole.toUpperCase();
            const metaColor = isCustomer ? "#9A7424" : "#334155";
            const metaText = `[${roleTag}] ${item.msg.senderName}  •  ${formatTimestamp(item.msg.sentAt)}`;

            svgParts.push(
                `<rect x="${bubbleX}" y="${y}" width="${bubbleMaxWidth}" height="${item.boxHeight}" rx="12" fill="${bubbleBg}" stroke="${bubbleBorder}" stroke-width="1.2"/>`,
                `<text x="${bubbleX + bubblePadX}" y="${y + bubblePadY + 14}" fill="${metaColor}" font-family="${FONT_FAMILY}" font-size="12" font-weight="700">${escapeXml(metaText)}</text>`
            );

            let lineY = y + bubblePadY + metaLineHeight + 18;
            for (const line of item.lines) {
                svgParts.push(
                    `<text x="${bubbleX + bubblePadX}" y="${lineY}" fill="#1E293B" font-family="${FONT_FAMILY}" font-size="14" font-weight="400">${escapeXml(line)}</text>`
                );
                lineY += bodyLineHeight;
            }

            y += item.boxHeight + 16;
        }
    }

    // Footer
    const footerY = height - footerHeight;
    svgParts.push(
        `<line x1="0" y1="${footerY}" x2="${width}" y2="${footerY}" stroke="#E5DEC9" stroke-width="1"/>`,
        `<text x="${paddingX}" y="${footerY + 28}" fill="#64748B" font-family="${FONT_FAMILY}" font-size="12" font-weight="500">Archived automatically by NEXORA upon provider arrival. Tamper-evident audit snapshot.</text>`,
        `</svg>`
    );

    const svg = svgParts.join("\n");
    const resvg = new Resvg(svg, {
        font: {
            loadSystemFonts: true,
            defaultFontFamily: "Segoe UI",
        },
    });
    const pngData = resvg.render();
    const buffer = Buffer.from(pngData.asPng());

    return {
        buffer,
        width: pngData.width,
        height: pngData.height,
    };
}
