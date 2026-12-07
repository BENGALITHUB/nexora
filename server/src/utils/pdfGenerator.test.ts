import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import {
    NEXORA_PDF_COLORS,
    generateNexoraPdf,
    generateSimplePdf,
    resolveNexoraLogoBuffer,
} from "./pdfGenerator.js";

function extractPdfTextTokens(pdfBuffer: Buffer): string {
    const raw = pdfBuffer.toString("latin1");
    const lines: string[] = [];
    const objRegex = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match: RegExpExecArray | null;
    while ((match = objRegex.exec(raw)) !== null) {
        const dict = match[1];
        if (/\/Subtype\s*\/Image/.test(dict)) continue;
        let content = Buffer.from(match[2], "latin1").toString("latin1");
        if (/\/Filter\s*\/FlateDecode/.test(dict)) {
            try {
                content = zlib.inflateSync(Buffer.from(match[2], "latin1")).toString("latin1");
            } catch {
                continue;
            }
        }
        for (const tjMatch of content.matchAll(/\[([^\]]+)\]\s*TJ/g)) {
            const text = Array.from(
                tjMatch[1].matchAll(/<([0-9a-fA-F]+)>/g),
                (m) => Buffer.from(m[1], "hex").toString("latin1")
            ).join("");
            if (text) lines.push(text);
        }
        for (const tMatch of content.matchAll(/<([0-9a-fA-F]+)>\s*Tj/g)) {
            lines.push(Buffer.from(tMatch[1], "hex").toString("latin1"));
        }
    }
    return lines.join("\n");
}

describe("Self-Hosted NEXORA PDF Generation System", () => {
    it("uses the exact NEXORA brand palette and resolves the project logo locally", () => {
        expect(NEXORA_PDF_COLORS.forestGreen).toBe("#214C3C");
        expect(NEXORA_PDF_COLORS.warmBeige).toBe("#E7E1D5");
        expect(NEXORA_PDF_COLORS.cream).toBe("#F8F7F2");
        expect(NEXORA_PDF_COLORS.terracotta).toBe("#D97855");
        expect(NEXORA_PDF_COLORS.charcoal).toBe("#252925");

        const logo = resolveNexoraLogoBuffer();
        expect(logo).not.toBeNull();
        expect(logo!.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    });

    it("renders headers, footers with generation date, Page X of Y, and NEXORA watermark across multi-page tables with repeated headers", async () => {
        const longRows = Array.from({ length: 48 }, (_, idx) => [
            `Worker ${idx + 1} with a very long descriptive name that wraps cleanly across cells`,
            `ASG-${1000 + idx}`,
            idx % 2 === 0 ? "ACTIVE" : "CONFIRMED",
            "5F / 1H / 0A",
            "INR 650",
            `INR ${(idx + 1) * 650}`,
        ]);

        const pdfBuffer = await generateNexoraPdf({
            title: "Multi-Page Crew Wage Report",
            subtitle: "Self-Hosted PDF Integration Test",
            referenceId: "REF-MULTI-01",
            generatedAt: "2026-12-05T00:00:00.000Z",
            sections: [
                {
                    type: "keyValue",
                    title: "Summary",
                    items: [
                        { label: "Client", value: "NEXORA Operations" },
                        { label: "Site", value: "Cooch Behar Sadar" },
                    ],
                },
                {
                    type: "table",
                    title: "Crew Breakdown",
                    columns: [
                        { header: "Worker Name", widthWeight: 2.5 },
                        { header: "Assignment ID", widthWeight: 1.5 },
                        { header: "Status", widthWeight: 1.2 },
                        { header: "Attendance", widthWeight: 1.4, align: "center" },
                        { header: "Daily Wage", widthWeight: 1.2, align: "right" },
                        { header: "Earned", widthWeight: 1.2, align: "right" },
                    ],
                    rows: longRows,
                },
            ],
        });

        expect(pdfBuffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
        const decoded = extractPdfTextTokens(pdfBuffer);

        expect(decoded).toContain("Multi-Page Crew Wage Report");
        expect(decoded).toContain("REF-MULTI-01");
        expect(decoded).toContain("Generated: 2026-12-05 00:00:00 UTC | NEXORA");
        expect(decoded).toContain("NEXORA");
        expect(decoded).toContain("Page 1 of ");
        expect(decoded).toContain("Page 2 of ");
        // Repeated table header on subsequent pages
        const headerOccurrences = decoded.match(/Assignment ID/g) || [];
        expect(headerOccurrences.length).toBeGreaterThanOrEqual(2);
    });

    it("handles empty tables, empty key-value sections, landscape orientation, and generateSimplePdf wrapper", async () => {
        const landscapeBuffer = await generateNexoraPdf({
            title: "Empty Landscape Report",
            orientation: "landscape",
            generatedAt: "2026-12-05T00:00:00.000Z",
            sections: [
                { type: "keyValue", title: "Empty Metadata", items: [] },
                {
                    type: "table",
                    title: "Empty Table",
                    columns: [
                        { header: "Column A" },
                        { header: "Column B" },
                    ],
                    rows: [],
                    emptyMessage: "No rows to display.",
                },
                {
                    type: "paragraph",
                    title: "Overflow Test",
                    text: "Very long paragraph ".repeat(40),
                },
            ],
        });

        expect(landscapeBuffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
        const decoded = extractPdfTextTokens(landscapeBuffer);
        expect(decoded).toContain("Empty Landscape Report");
        expect(decoded).toContain("No details available.");
        expect(decoded).toContain("No rows to display.");
        expect(decoded).toContain("Page 1 of 1");

        const simpleBuffer = await generateSimplePdf("Simple Wrapper Doc", [
            { text: "Line one ₹500 — test" },
        ]);
        expect(simpleBuffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
        const decodedSimple = extractPdfTextTokens(simpleBuffer);
        expect(decodedSimple).toContain("Simple Wrapper Doc");
        expect(decodedSimple).toContain("INR 500 - test");
    });
});
