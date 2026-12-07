import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import {
    NEXORA_PDF_COLORS,
    formatPdfCurrency,
    formatPdfDate,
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

describe("Self-Hosted NEXORA PDF Design System", () => {
    it("uses the exact NEXORA brand palette, formatting helpers, and resolves the project logo locally", () => {
        expect(NEXORA_PDF_COLORS.forestGreen).toBe("#214C3C");
        expect(NEXORA_PDF_COLORS.warmBeige).toBe("#E7E1D5");
        expect(NEXORA_PDF_COLORS.cream).toBe("#F8F7F2");
        expect(NEXORA_PDF_COLORS.terracotta).toBe("#D97855");
        expect(NEXORA_PDF_COLORS.charcoal).toBe("#252925");

        expect(formatPdfCurrency(12500)).toBe("INR 12,500");
        expect(formatPdfDate("2026-12-07")).toContain("2026");

        const logo = resolveNexoraLogoBuffer();
        expect(logo).not.toBeNull();
        expect(logo!.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    });

    it("renders headers, footers with Page X of Y, NEXORA watermark, key-value tables, and repeated multi-page table headers", async () => {
        const longRows = Array.from({ length: 45 }, (_, idx) => [
            `Worker ${idx + 1} with extended descriptive role for wrapping verification`,
            `ASG-${1000 + idx}`,
            idx % 2 === 0 ? "ACTIVE" : "CONFIRMED",
            "5F / 1H / 0A",
            "INR 650",
            `INR ${(idx + 1) * 650}`,
        ]);

        const pdfBuffer = await generateNexoraPdf({
            title: "Multi-Page Crew Wage Report",
            subtitle: "Self-Hosted PDF Design System Test",
            referenceId: "REF-MULTI-01",
            generatedAt: "2026-12-07T07:00:00.000Z",
            sections: [
                {
                    type: "keyValue",
                    title: "Agreement Summary",
                    items: [
                        { label: "Client", value: "NEXORA Operations" },
                        { label: "Status", value: "ACTIVE", highlight: true },
                    ],
                },
                {
                    type: "table",
                    title: "Crew Breakdown",
                    columns: [
                        { header: "Worker Name", widthWeight: 2.4 },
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

        expect(decoded).toContain("NEXORA SERVICES & MANPOWER");
        expect(decoded).toContain("Multi-Page Crew Wage Report");
        expect(decoded).toContain("REF-MULTI-01");
        expect(decoded).toContain("Field");
        expect(decoded).toContain("Information");
        expect(decoded).toContain("NEXORA");
        expect(decoded).toContain("Page 1 of ");
        expect(decoded).toContain("Page 2 of ");
        // Repeated table header on subsequent pages
        const headerOccurrences = decoded.match(/Assignment ID/g) || [];
        expect(headerOccurrences.length).toBeGreaterThanOrEqual(2);
    });

    it("handles empty tables, empty key-value tables, auto landscape, long paragraphs, and generateSimplePdf wrapper", async () => {
        const autoLandscapeBuffer = await generateNexoraPdf({
            title: "Empty Auto Landscape Report",
            orientation: "auto",
            generatedAt: "2026-12-07T07:00:00.000Z",
            sections: [
                { type: "keyValue", title: "Empty Metadata", items: [] },
                {
                    type: "table",
                    title: "Wide Empty Table",
                    columns: [
                        { header: "Col 1" },
                        { header: "Col 2" },
                        { header: "Col 3" },
                        { header: "Col 4" },
                        { header: "Col 5" },
                        { header: "Col 6" },
                    ],
                    rows: [],
                    emptyMessage: "No rows to display.",
                },
                {
                    type: "paragraph",
                    title: "Work Description",
                    text: "Very long paragraph ".repeat(35),
                },
            ],
        });

        expect(autoLandscapeBuffer.subarray(0, 8).toString("utf8")).toBe("%PDF-1.4");
        // Verify A4 landscape MediaBox [0 0 841.89 595.28]
        expect(autoLandscapeBuffer.toString("latin1")).toContain("841.89 595.28");
        const decoded = extractPdfTextTokens(autoLandscapeBuffer);
        expect(decoded).toContain("Empty Auto Landscape Report");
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

        // Verify 1-page document does not overflow into extra footer/page-number pages
        const pageCountMatch = simpleBuffer.toString("latin1").match(/\/Type\s*\/Pages\b[\s\S]*?\/Count\s+(\d+)/);
        expect(Number(pageCountMatch?.[1])).toBe(1);
    });

    it("keeps a standard Manpower Service Agreement on 1 page without extra metadata/page-number pages", async () => {
        const agreementBuffer = await generateNexoraPdf({
            title: "Manpower Service Agreement",
            subtitle: "Agreement Reference: MPR-2026-300001",
            referenceId: "MPR-2026-300001",
            orientation: "portrait",
            generatedAt: "2026-12-07T07:00:00.000Z",
            sections: [
                {
                    type: "keyValue",
                    title: "Agreement Summary",
                    items: [
                        { label: "Agreement Reference", value: "MPR-2026-300001" },
                        { label: "Status", value: "ASSIGNED", highlight: true },
                        { label: "Generated Date", value: "07 Dec 2026, 12:30 pm IST" },
                    ],
                },
                {
                    type: "keyValue",
                    title: "Client and Work Site Details",
                    items: [
                        { label: "Client Name", value: "Siraj Ali" },
                        { label: "Contact Number", value: "+91 8116245321" },
                        { label: "Work Title", value: "Warehouse Crew" },
                        { label: "Service Category", value: "Manpower" },
                        { label: "Site Address", value: "Dinhata Main Road, Cooch Behar - 736135" },
                    ],
                },
                {
                    type: "keyValue",
                    title: "Contract Terms and Wage Structure",
                    items: [
                        { label: "Contract Period", value: "07 Dec 2026 to 10 Dec 2026 (4 day(s))" },
                        { label: "Working Hours", value: "09:00 AM - 06:00 PM" },
                        { label: "Workers Requested", value: "4" },
                        { label: "Confirmed Workers", value: "4" },
                        { label: "Daily Wage Per Worker", value: "INR 600" },
                        { label: "Estimated Contract Budget", value: "INR 9,600", highlight: true },
                        { label: "Assigned Supervisor", value: "Monidip Mukherjee" },
                    ],
                },
                {
                    type: "paragraph",
                    title: "Work Description",
                    text: "Loading and warehouse sorting crew for 4 days.",
                },
            ],
        });

        const pageCountMatch = agreementBuffer
            .toString("latin1")
            .match(/\/Type\s*\/Pages\b[\s\S]*?\/Count\s+(\d+)/);
        expect(Number(pageCountMatch?.[1])).toBe(1);

        const decoded = extractPdfTextTokens(agreementBuffer);
        expect(decoded).toContain("Page 1 of 1");
        expect(decoded).toContain("Manpower Service Agreement");
        expect(decoded).toContain("MPR-2026-300001");
    });
});
