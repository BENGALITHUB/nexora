import zlib from "node:zlib";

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

// Compact 5x7 bitmap pixel font for printable ASCII (0x20 - 0x7E)
const FONT_5X7: Record<string, string[]> = {
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
    '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
    "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
    "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
    "%": ["11000", "11001", "00010", "00100", "01000", "10011", "00011"],
    "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
    "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
    "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
    ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
    "*": ["00000", "00100", "10101", "01110", "10101", "00100", "00000"],
    "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
    ",": ["00000", "00000", "00000", "00000", "00000", "00100", "01000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
    "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
    "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
    ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
    "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
    "@": ["01110", "10001", "10111", "10101", "10110", "10000", "01110"],
    A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
    E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
    "\\": ["10000", "01000", "01000", "00100", "00010", "00010", "00001"],
    "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
    "^": ["00100", "01010", "10001", "00000", "00000", "00000", "00000"],
    "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
    "`": ["01000", "00100", "00010", "00000", "00000", "00000", "00000"],
    a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
    b: ["10000", "10000", "10110", "11001", "10001", "10001", "11110"],
    c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
    d: ["00001", "00001", "01101", "10011", "10001", "10001", "01111"],
    e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
    f: ["00110", "01001", "01000", "11100", "01000", "01000", "01000"],
    g: ["00000", "00000", "01111", "10001", "01111", "00001", "01110"],
    h: ["10000", "10000", "10110", "11001", "10001", "10001", "10001"],
    i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
    j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
    k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
    l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
    m: ["00000", "00000", "11010", "10101", "10101", "10001", "10001"],
    n: ["00000", "00000", "10110", "11001", "10001", "10001", "10001"],
    o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
    p: ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
    q: ["00000", "00000", "01101", "10011", "01111", "00001", "00001"],
    r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
    s: ["00000", "00000", "01110", "10000", "01110", "00001", "11110"],
    t: ["01000", "01000", "11100", "01000", "01000", "01001", "00110"],
    u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
    v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
    w: ["00000", "00000", "10001", "10001", "10101", "10101", "01010"],
    x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
    y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
    z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
    "{": ["00010", "00100", "00100", "01000", "00100", "00100", "00010"],
    "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
    "}": ["01000", "00100", "00100", "00010", "00100", "00100", "01000"],
    "~": ["00000", "00000", "01001", "10110", "00000", "00000", "00000"],
};

function sanitizeAscii(input: string): string {
    return String(input || "")
        .replace(/₹/g, "Rs.")
        .replace(/[—–]/g, "-")
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/[^\x20-\x7E]/g, " ");
}

function wrapText(text: string, maxChars: number): string[] {
    const clean = sanitizeAscii(text).trim();
    if (!clean) return [""];
    const lines: string[] = [];
    for (const paragraph of clean.split(/\r?\n/)) {
        const words = paragraph.split(/\s+/).filter(Boolean);
        if (words.length === 0) {
            lines.push("");
            continue;
        }
        let current = "";
        for (const word of words) {
            if (!current) {
                current = word.length > maxChars ? word.slice(0, maxChars) : word;
                let rest = word.length > maxChars ? word.slice(maxChars) : "";
                while (rest.length > 0) {
                    lines.push(current);
                    current = rest.slice(0, maxChars);
                    rest = rest.slice(maxChars);
                }
            } else if (current.length + 1 + word.length <= maxChars) {
                current += ` ${word}`;
            } else {
                lines.push(current);
                current = word.length > maxChars ? word.slice(0, maxChars) : word;
                let rest = word.length > maxChars ? word.slice(maxChars) : "";
                while (rest.length > 0) {
                    lines.push(current);
                    current = rest.slice(0, maxChars);
                    rest = rest.slice(maxChars);
                }
            }
        }
        if (current) lines.push(current);
    }
    return lines.length > 0 ? lines : [""];
}

function formatTime(val: Date | string): string {
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

type RGB = [number, number, number];

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
    const typeBuf = Buffer.from(type, "ascii");
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcInput = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(crcInput), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

class PixelCanvas {
    readonly width: number;
    readonly height: number;
    private readonly pixels: Uint8Array;

    constructor(width: number, height: number, bg: RGB) {
        this.width = width;
        this.height = height;
        this.pixels = new Uint8Array(width * height * 3);
        this.fillRect(0, 0, width, height, bg);
    }

    setPixel(x: number, y: number, color: RGB): void {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
        const idx = (y * this.width + x) * 3;
        this.pixels[idx] = color[0];
        this.pixels[idx + 1] = color[1];
        this.pixels[idx + 2] = color[2];
    }

    fillRect(x: number, y: number, w: number, h: number, color: RGB): void {
        const x0 = Math.max(0, Math.floor(x));
        const y0 = Math.max(0, Math.floor(y));
        const x1 = Math.min(this.width, Math.floor(x + w));
        const y1 = Math.min(this.height, Math.floor(y + h));
        for (let py = y0; py < y1; py++) {
            for (let px = x0; px < x1; px++) {
                const idx = (py * this.width + px) * 3;
                this.pixels[idx] = color[0];
                this.pixels[idx + 1] = color[1];
                this.pixels[idx + 2] = color[2];
            }
        }
    }

    strokeRect(x: number, y: number, w: number, h: number, color: RGB, thickness = 1): void {
        this.fillRect(x, y, w, thickness, color);
        this.fillRect(x, y + h - thickness, w, thickness, color);
        this.fillRect(x, y, thickness, h, color);
        this.fillRect(x + w - thickness, y, thickness, h, color);
    }

    drawText(text: string, x: number, y: number, color: RGB, scale = 2): void {
        const clean = sanitizeAscii(text);
        const advance = 6 * scale;
        for (let i = 0; i < clean.length; i++) {
            const glyph = FONT_5X7[clean[i]] || FONT_5X7[" "];
            const gx = x + i * advance;
            for (let row = 0; row < 7; row++) {
                const bits = glyph[row];
                for (let col = 0; col < 5; col++) {
                    if (bits[col] === "1") {
                        this.fillRect(gx + col * scale, y + row * scale, scale, scale, color);
                    }
                }
            }
        }
    }

    toPngBuffer(): Buffer {
        const stride = this.width * 3;
        const raw = Buffer.alloc((stride + 1) * this.height);
        for (let y = 0; y < this.height; y++) {
            const rowStart = y * (stride + 1);
            raw[rowStart] = 0; // filter type None
            raw.set(this.pixels.subarray(y * stride, (y + 1) * stride), rowStart + 1);
        }

        const ihdr = Buffer.alloc(13);
        ihdr.writeUInt32BE(this.width, 0);
        ihdr.writeUInt32BE(this.height, 4);
        ihdr[8] = 8; // bit depth
        ihdr[9] = 2; // RGB
        ihdr[10] = 0;
        ihdr[11] = 0;
        ihdr[12] = 0;

        const idat = zlib.deflateSync(raw, { level: 6 });
        const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

        return Buffer.concat([
            signature,
            pngChunk("IHDR", ihdr),
            pngChunk("IDAT", idat),
            pngChunk("IEND", Buffer.alloc(0)),
        ]);
    }
}

interface PreparedBubble {
    isCustomer: boolean;
    metaLine: string;
    lines: string[];
    boxHeight: number;
}

/**
 * Renders the full Customer-Provider chat transcript into a valid PNG image buffer
 * suitable for permanent Cloudinary archival and Admin Proof review.
 */
export function generateChatTranscriptPng(input: ChatTranscriptInput): {
    buffer: Buffer;
    width: number;
    height: number;
} {
    const width = 920;
    const headerHeight = 132;
    const footerHeight = 46;
    const paddingX = 28;
    const bubbleWidth = 640;
    const lineHeight = 20;
    const maxCharsPerLine = 48;

    const prepared: PreparedBubble[] = input.messages.map((msg) => {
        const isCustomer = msg.senderRole === "customer";
        const roleTag = isCustomer ? "CUSTOMER" : msg.senderRole === "provider" ? "PROVIDER" : "ADMIN";
        const metaLine = `[${roleTag}] ${msg.senderName}  |  ${formatTime(msg.sentAt)}`;
        const lines = wrapText(msg.text, maxCharsPerLine);
        const boxHeight = 16 + 18 + lines.length * lineHeight + 14;
        return { isCustomer, metaLine, lines, boxHeight };
    });

    const contentHeight =
        prepared.length === 0
            ? 100
            : prepared.reduce((acc, item) => acc + item.boxHeight + 16, 20);
    const height = Math.max(320, headerHeight + contentHeight + footerHeight);

    const BG: RGB = [248, 246, 241]; // #F8F6F1
    const NAVY: RGB = [16, 31, 48]; // #101F30
    const GOLD: RGB = [198, 165, 107]; // #C6A56B
    const WHITE: RGB = [255, 255, 255];
    const CREAM_BUBBLE: RGB = [253, 246, 228];
    const BORDER_GRAY: RGB = [225, 219, 208];
    const TEXT_DARK: RGB = [16, 31, 48];
    const TEXT_MUTED: RGB = [95, 108, 104];
    const TEXT_GOLD_DARK: RGB = [142, 110, 52];

    const canvas = new PixelCanvas(width, height, BG);

    // Header
    canvas.fillRect(0, 0, width, headerHeight, NAVY);
    canvas.fillRect(0, headerHeight - 4, width, 4, GOLD);
    canvas.drawText("NEXORA VERIFIED CHAT PROOF", paddingX, 20, GOLD, 2);
    canvas.drawText(
        `Booking: ${input.bookingId}  |  Service: ${input.serviceName}`.slice(0, 68),
        paddingX,
        48,
        WHITE,
        2
    );
    canvas.drawText(
        `Customer: ${input.customerName}   <->   Provider: ${input.providerName}`.slice(0, 68),
        paddingX,
        74,
        [224, 217, 205],
        2
    );
    canvas.drawText(
        `Arrived: ${formatTime(input.arrivedAt)}  |  Total Messages: ${input.messages.length}`,
        paddingX,
        100,
        [165, 178, 174],
        2
    );

    // Messages
    let y = headerHeight + 20;
    if (prepared.length === 0) {
        canvas.fillRect(paddingX, y, width - paddingX * 2, 64, WHITE);
        canvas.strokeRect(paddingX, y, width - paddingX * 2, 64, BORDER_GRAY, 1);
        canvas.drawText(
            "No text messages were exchanged prior to provider arrival.",
            paddingX + 24,
            y + 24,
            TEXT_MUTED,
            2
        );
    } else {
        for (const bubble of prepared) {
            const bx = bubble.isCustomer ? width - paddingX - bubbleWidth : paddingX;
            const fillColor = bubble.isCustomer ? CREAM_BUBBLE : WHITE;
            const borderColor = bubble.isCustomer ? GOLD : BORDER_GRAY;
            const metaColor = bubble.isCustomer ? TEXT_GOLD_DARK : TEXT_MUTED;

            canvas.fillRect(bx, y, bubbleWidth, bubble.boxHeight, fillColor);
            canvas.strokeRect(bx, y, bubbleWidth, bubble.boxHeight, borderColor, 1);
            canvas.drawText(bubble.metaLine.slice(0, 50), bx + 16, y + 12, metaColor, 2);

            let lineY = y + 36;
            for (const line of bubble.lines) {
                canvas.drawText(line, bx + 16, lineY, TEXT_DARK, 2);
                lineY += lineHeight;
            }
            y += bubble.boxHeight + 16;
        }
    }

    // Footer
    canvas.fillRect(0, height - footerHeight, width, footerHeight, [240, 236, 227]);
    canvas.fillRect(0, height - footerHeight, width, 1, BORDER_GRAY);
    canvas.drawText(
        `Archived automatically on PROVIDER_ARRIVED  |  Ref: CONV-${input.bookingId}`,
        paddingX,
        height - 29,
        TEXT_MUTED,
        2
    );

    return {
        buffer: canvas.toPngBuffer(),
        width,
        height,
    };
}
