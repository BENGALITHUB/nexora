import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

export const NEXORA_PDF_COLORS = {
    forestGreen: "#214C3C",
    warmBeige: "#E7E1D5",
    cream: "#F8F7F2",
    terracotta: "#D97855",
    charcoal: "#252925",
    mutedText: "#5B635E",
    white: "#FFFFFF",
} as const;

export interface PdfLine {
    text: string;
    bold?: boolean;
    size?: number;
}

export interface NexoraPdfKeyValueItem {
    label: string;
    value: string;
    highlight?: boolean;
}

export interface NexoraPdfTableColumn {
    header: string;
    widthWeight?: number;
    align?: "left" | "right" | "center";
}

export type NexoraPdfSection =
    | {
          type: "keyValue";
          title: string;
          items: NexoraPdfKeyValueItem[];
          fieldHeader?: string;
          valueHeader?: string;
      }
    | {
          type: "table";
          title: string;
          columns: NexoraPdfTableColumn[];
          rows: string[][];
          emptyMessage?: string;
      }
    | {
          type: "paragraph";
          title: string;
          text: string;
      }
    | {
          type: "callout";
          label: string;
          value: string;
          tone?: "primary" | "accent";
      };

export interface NexoraPdfDocumentSpec {
    title: string;
    subtitle?: string;
    referenceId?: string;
    orientation?: "portrait" | "landscape" | "auto";
    generatedAt?: Date | string;
    sections: NexoraPdfSection[];
}

export function sanitizePdfText(input: unknown): string {
    return String(input ?? "")
        .replace(/₹/g, "INR ")
        .replace(/[—–]/g, "-")
        .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, " ");
}

export function formatPdfCurrency(amount: unknown): string {
    const num = Number(amount);
    if (!Number.isFinite(num)) return "INR 0";
    return `INR ${Math.round(num).toLocaleString("en-IN")}`;
}

export function formatPdfDate(value: Date | string | undefined | null): string {
    if (!value) return "-";
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return sanitizePdfText(value) || "-";
    return new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(d);
}

export function formatPdfDateTime(value: Date | string | undefined | null): string {
    if (!value) return "-";
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return sanitizePdfText(value) || "-";
    return `${new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
    }).format(d)} IST`;
}

export function formatPdfPhone(phone: unknown): string {
    const raw = String(phone ?? "").trim();
    if (!raw) return "-";
    return sanitizePdfText(raw);
}

let cachedLogoBuffer: Buffer | null | undefined;

export function resolveNexoraLogoBuffer(): Buffer | null {
    if (cachedLogoBuffer !== undefined) {
        return cachedLogoBuffer;
    }
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
        path.resolve(currentDir, "../../../client/src/assets/brand/nexora-brand-identity-v1.png"),
        path.resolve(currentDir, "../../../../client/src/assets/brand/nexora-brand-identity-v1.png"),
        path.resolve(process.cwd(), "../client/src/assets/brand/nexora-brand-identity-v1.png"),
        path.resolve(process.cwd(), "client/src/assets/brand/nexora-brand-identity-v1.png"),
    ];
    for (const candidate of candidates) {
        try {
            if (fs.existsSync(candidate)) {
                cachedLogoBuffer = fs.readFileSync(candidate);
                return cachedLogoBuffer;
            }
        } catch {
            // Try next candidate
        }
    }
    cachedLogoBuffer = null;
    return null;
}

const PAGE_MARGIN = 42;
const HEADER_HEIGHT = 74;
const FOOTER_HEIGHT = 38;

function drawVectorFallbackLogo(doc: PDFKit.PDFDocument, x: number, y: number, size: number) {
    doc.save();
    doc.circle(x + size / 2, y + size / 2, size / 2).fill(NEXORA_PDF_COLORS.forestGreen);
    doc.circle(x + size / 2, y + size / 2, size / 2 - 3)
        .lineWidth(1.2)
        .stroke(NEXORA_PDF_COLORS.warmBeige);
    doc.fillColor(NEXORA_PDF_COLORS.cream)
        .font("Helvetica-Bold")
        .fontSize(size * 0.45)
        .text("N", x, y + size * 0.28, { width: size, align: "center", lineBreak: false });
    doc.restore();
}

function drawPageWatermark(doc: PDFKit.PDFDocument) {
    const prevX = doc.x;
    const prevY = doc.y;
    const prevBottom = doc.page.margins.bottom;
    const prevTop = doc.page.margins.top;
    const centerX = doc.page.width / 2;
    const centerY = doc.page.height / 2;
    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;
    doc.save();
    try {
        doc.opacity(0.055);
        doc.translate(centerX, centerY);
        doc.rotate(-35);
        doc.fillColor(NEXORA_PDF_COLORS.forestGreen)
            .font("Helvetica-Bold")
            .fontSize(68)
            .text("NEXORA", -160, -32, { width: 320, align: "center", lineBreak: false });
    } finally {
        doc.restore();
        doc.page.margins.top = prevTop;
        doc.page.margins.bottom = prevBottom;
        doc.x = prevX;
        doc.y = prevY;
    }
}

function drawPageHeader(
    doc: PDFKit.PDFDocument,
    spec: NexoraPdfDocumentSpec,
    logoBuffer: Buffer | null,
    isFirstPage: boolean
) {
    const prevX = doc.x;
    const prevY = doc.y;
    const prevTop = doc.page.margins.top;
    const prevBottom = doc.page.margins.bottom;
    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - PAGE_MARGIN * 2;
    const topY = 22;

    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;
    doc.save();
    try {
        doc.rect(PAGE_MARGIN, topY, contentWidth, 4).fill(NEXORA_PDF_COLORS.forestGreen);
        doc.rect(PAGE_MARGIN + contentWidth * 0.72, topY, contentWidth * 0.28, 4).fill(
            NEXORA_PDF_COLORS.terracotta
        );

        const logoY = topY + 10;
        const logoSize = 36;
        if (logoBuffer) {
            doc.image(logoBuffer, PAGE_MARGIN, logoY, { fit: [logoSize, logoSize] });
        } else {
            drawVectorFallbackLogo(doc, PAGE_MARGIN, logoY, logoSize);
        }

        const textX = PAGE_MARGIN + logoSize + 10;
        const badgeWidth = spec.referenceId ? 138 : 0;
        const textWidth = contentWidth - logoSize - 14 - badgeWidth;

        doc.fillColor(NEXORA_PDF_COLORS.terracotta)
            .font("Helvetica-Bold")
            .fontSize(7.5)
            .text("NEXORA SERVICES & MANPOWER", textX, logoY, {
                width: textWidth,
                lineBreak: false,
            });

        doc.fillColor(NEXORA_PDF_COLORS.forestGreen)
            .font("Helvetica-Bold")
            .fontSize(isFirstPage ? 13.5 : 11)
            .text(sanitizePdfText(spec.title), textX, logoY + 10, {
                width: textWidth,
                ellipsis: true,
                lineBreak: false,
            });

        const subText = spec.subtitle
            ? sanitizePdfText(spec.subtitle)
            : "Official NEXORA Operations Document";
        doc.fillColor(NEXORA_PDF_COLORS.mutedText)
            .font("Helvetica")
            .fontSize(8)
            .text(subText, textX, logoY + (isFirstPage ? 27 : 24), {
                width: textWidth,
                ellipsis: true,
                lineBreak: false,
            });

        if (spec.referenceId) {
            const badgeX = pageWidth - PAGE_MARGIN - badgeWidth;
            doc.roundedRect(badgeX, logoY + 4, badgeWidth, 24, 4)
                .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
            doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                .font("Helvetica-Bold")
                .fontSize(8)
                .text(sanitizePdfText(spec.referenceId), badgeX + 6, logoY + 12, {
                    width: badgeWidth - 12,
                    align: "center",
                    ellipsis: true,
                    lineBreak: false,
                });
        }

        const dividerY = topY + HEADER_HEIGHT - 12;
        doc.moveTo(PAGE_MARGIN, dividerY)
            .lineTo(pageWidth - PAGE_MARGIN, dividerY)
            .lineWidth(1)
            .stroke(NEXORA_PDF_COLORS.warmBeige);
    } finally {
        doc.restore();
        doc.page.margins.top = prevTop;
        doc.page.margins.bottom = prevBottom;
        doc.x = prevX;
        doc.y = prevY;
    }
}

function drawPageFooter(
    doc: PDFKit.PDFDocument,
    generatedLabel: string,
    referenceId: string | undefined,
    pageNum: number,
    totalPages: number
) {
    const prevX = doc.x;
    const prevY = doc.y;
    const prevTop = doc.page.margins.top;
    const prevBottom = doc.page.margins.bottom;
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - PAGE_MARGIN * 2;
    const footerLineY = pageHeight - FOOTER_HEIGHT - 6;
    const footerTextY = footerLineY + 8;

    // Temporarily zero margins so PDFKit never triggers an automatic page break while drawing the footer
    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;
    doc.save();
    try {
        doc.moveTo(PAGE_MARGIN, footerLineY)
            .lineTo(pageWidth - PAGE_MARGIN, footerLineY)
            .lineWidth(0.75)
            .stroke(NEXORA_PDF_COLORS.warmBeige);

        const refSuffix = referenceId ? ` | Ref: ${sanitizePdfText(referenceId)}` : "";
        doc.fillColor(NEXORA_PDF_COLORS.mutedText)
            .font("Helvetica")
            .fontSize(8)
            .text(`NEXORA | Generated: ${generatedLabel}${refSuffix}`, PAGE_MARGIN, footerTextY, {
                width: contentWidth * 0.76,
                align: "left",
                ellipsis: true,
                lineBreak: false,
            });

        doc.fillColor(NEXORA_PDF_COLORS.charcoal)
            .font("Helvetica-Bold")
            .fontSize(8)
            .text(`Page ${pageNum} of ${totalPages}`, PAGE_MARGIN, footerTextY, {
                width: contentWidth,
                align: "right",
                lineBreak: false,
            });
    } finally {
        doc.restore();
        doc.page.margins.top = prevTop;
        doc.page.margins.bottom = prevBottom;
        doc.x = prevX;
        doc.y = prevY;
    }
}

function resolveOrientation(spec: NexoraPdfDocumentSpec): "portrait" | "landscape" {
    if (spec.orientation === "portrait" || spec.orientation === "landscape") {
        return spec.orientation;
    }
    const needsLandscape = spec.sections.some((section) => {
        if (section.type !== "table") return false;
        const totalWeight = section.columns.reduce((acc, c) => acc + (c.widthWeight || 1), 0);
        return section.columns.length >= 6 || totalWeight >= 9.5;
    });
    return needsLandscape ? "landscape" : "portrait";
}

export async function generateNexoraPdf(
    spec: NexoraPdfDocumentSpec
): Promise<Buffer> {
    const logoBuffer = resolveNexoraLogoBuffer();
    const layout = resolveOrientation(spec);
    const generatedDate = spec.generatedAt ? new Date(spec.generatedAt) : new Date();
    const generatedLabel = Number.isNaN(generatedDate.getTime())
        ? sanitizePdfText(spec.generatedAt || "-")
        : formatPdfDateTime(generatedDate);

    const doc = new PDFDocument({
        size: "A4",
        layout,
        margins: {
            top: 22 + HEADER_HEIGHT,
            bottom: FOOTER_HEIGHT + 16,
            left: PAGE_MARGIN,
            right: PAGE_MARGIN,
        },
        bufferPages: true,
        compress: true,
        pdfVersion: "1.4",
        info: {
            Title: sanitizePdfText(spec.title),
            Author: "NEXORA",
            Creator: "NEXORA Self-Hosted PDF Engine",
        },
    });

    // Draw watermark on page 1 and every newly added page BEFORE body content so text & tables sit on top
    drawPageWatermark(doc);
    doc.on("pageAdded", () => {
        drawPageWatermark(doc);
    });

    const chunks: Buffer[] = [];
    const bufferPromise = new Promise<Buffer>((resolve, reject) => {
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
    });

    const contentWidth = () => doc.page.width - PAGE_MARGIN * 2;
    const maxBodyY = () => doc.page.height - FOOTER_HEIGHT - 16;
    const startBodyY = 22 + HEADER_HEIGHT;

    const ensureSpace = (neededHeight: number) => {
        if (doc.y + neededHeight > maxBodyY()) {
            doc.addPage();
            doc.y = startBodyY;
        }
    };

    const drawSectionHeading = (heading: string) => {
        ensureSpace(32);
        const y = doc.y;
        doc.save();
        doc.rect(PAGE_MARGIN, y + 2, 3, 12).fill(NEXORA_PDF_COLORS.terracotta);
        doc.fillColor(NEXORA_PDF_COLORS.forestGreen)
            .font("Helvetica-Bold")
            .fontSize(10.5)
            .text(sanitizePdfText(heading).toUpperCase(), PAGE_MARGIN + 9, y + 2, {
                width: contentWidth() - 9,
            });
        doc.restore();
        doc.y = y + 20;
    };

    const renderStructuredTable = (
        columns: NexoraPdfTableColumn[],
        rows: string[][],
        emptyMessage?: string,
        highlightedRows?: Set<number>
    ) => {
        const totalW = contentWidth();
        const totalWeight = columns.reduce((acc, c) => acc + (c.widthWeight || 1), 0);
        const colWidths = columns.map(
            (c) => ((c.widthWeight || 1) / (totalWeight || 1)) * totalW
        );

        const drawTableHeader = () => {
            const headerH = 24;
            ensureSpace(headerH + 18);
            const y = doc.y;
            doc.save();
            doc.rect(PAGE_MARGIN, y, totalW, headerH).fill(NEXORA_PDF_COLORS.forestGreen);
            let x = PAGE_MARGIN;
            columns.forEach((col, idx) => {
                doc.fillColor(NEXORA_PDF_COLORS.white)
                    .font("Helvetica-Bold")
                    .fontSize(8.5)
                    .text(sanitizePdfText(col.header), x + 8, y + 7, {
                        width: Math.max(12, colWidths[idx] - 16),
                        align: col.align || "left",
                        ellipsis: true,
                        lineBreak: false,
                    });
                x += colWidths[idx];
            });
            doc.restore();
            doc.y = y + headerH;
        };

        drawTableHeader();

        if (rows.length === 0) {
            ensureSpace(28);
            const emptyY = doc.y;
            doc.save();
            doc.rect(PAGE_MARGIN, emptyY, totalW, 24)
                .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
            doc.fillColor(NEXORA_PDF_COLORS.mutedText)
                .font("Helvetica")
                .fontSize(8.5)
                .text(
                    sanitizePdfText(emptyMessage || "No records available."),
                    PAGE_MARGIN + 8,
                    emptyY + 7,
                    { width: totalW - 16, align: "center" }
                );
            doc.restore();
            doc.y = emptyY + 34;
            return;
        }

        rows.forEach((row, rowIndex) => {
            const isHighlighted = highlightedRows?.has(rowIndex) ?? false;
            doc.font(isHighlighted ? "Helvetica-Bold" : "Helvetica").fontSize(8.5);
            let maxCellH = 14;
            columns.forEach((_, idx) => {
                const cellText = sanitizePdfText(row[idx] ?? "");
                const h = doc.heightOfString(cellText, {
                    width: Math.max(12, colWidths[idx] - 16),
                });
                if (h > maxCellH) maxCellH = h;
            });
            const rowH = maxCellH + 10;

            if (doc.y + rowH > maxBodyY()) {
                doc.addPage();
                doc.y = startBodyY;
                drawTableHeader();
            }

            const y = doc.y;
            const bgColor = isHighlighted
                ? NEXORA_PDF_COLORS.cream
                : rowIndex % 2 === 0
                  ? NEXORA_PDF_COLORS.white
                  : NEXORA_PDF_COLORS.cream;
            doc.save();
            doc.rect(PAGE_MARGIN, y, totalW, rowH)
                .fillAndStroke(bgColor, NEXORA_PDF_COLORS.warmBeige);

            let x = PAGE_MARGIN;
            columns.forEach((col, idx) => {
                const isValueCol = idx > 0;
                doc.fillColor(
                    isHighlighted && isValueCol
                        ? NEXORA_PDF_COLORS.forestGreen
                        : NEXORA_PDF_COLORS.charcoal
                )
                    .font(isHighlighted || idx === 0 ? "Helvetica-Bold" : "Helvetica")
                    .fontSize(8.5)
                    .text(sanitizePdfText(row[idx] ?? "-"), x + 8, y + 5, {
                        width: Math.max(12, colWidths[idx] - 16),
                        align: col.align || "left",
                    });
                x += colWidths[idx];
            });
            doc.restore();
            doc.y = y + rowH;
        });

        doc.y += 10;
    };

    doc.y = startBodyY;

    for (const section of spec.sections) {
        if (section.type === "keyValue") {
            drawSectionHeading(section.title);
            const highlightedRows = new Set<number>();
            const tableRows = section.items.map((item, idx) => {
                if (item.highlight) highlightedRows.add(idx);
                return [item.label, item.value || "-"];
            });
            renderStructuredTable(
                [
                    { header: section.fieldHeader || "Field", widthWeight: 1.3 },
                    { header: section.valueHeader || "Information", widthWeight: 2.7 },
                ],
                tableRows,
                "No details available.",
                highlightedRows
            );
        } else if (section.type === "table") {
            drawSectionHeading(section.title);
            renderStructuredTable(section.columns, section.rows, section.emptyMessage);
        } else if (section.type === "paragraph") {
            drawSectionHeading(section.title);
            const cleanText = sanitizePdfText(section.text || "-");
            doc.font("Helvetica").fontSize(9);
            const textH = doc.heightOfString(cleanText, { width: contentWidth() - 18 });
            const boxH = Math.max(30, textH + 16);
            ensureSpace(boxH + 8);
            const y = doc.y;
            doc.save();
            doc.roundedRect(PAGE_MARGIN, y, contentWidth(), boxH, 4)
                .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
            doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                .font("Helvetica")
                .fontSize(9)
                .text(cleanText, PAGE_MARGIN + 9, y + 8, {
                    width: contentWidth() - 18,
                });
            doc.restore();
            doc.y = y + boxH + 10;
        } else if (section.type === "callout") {
            const cleanVal = sanitizePdfText(section.value);
            doc.font("Helvetica-Bold").fontSize(10);
            const valH = doc.heightOfString(cleanVal, { width: contentWidth() - 24 });
            const boxH = Math.max(38, 18 + valH + 10);
            ensureSpace(boxH + 8);
            const y = doc.y;
            const accentColor =
                section.tone === "accent"
                    ? NEXORA_PDF_COLORS.terracotta
                    : NEXORA_PDF_COLORS.forestGreen;
            doc.save();
            doc.roundedRect(PAGE_MARGIN, y, contentWidth(), boxH, 5)
                .fillAndStroke(NEXORA_PDF_COLORS.cream, accentColor);
            doc.rect(PAGE_MARGIN, y, 5, boxH).fill(accentColor);
            doc.fillColor(accentColor)
                .font("Helvetica-Bold")
                .fontSize(8)
                .text(sanitizePdfText(section.label).toUpperCase(), PAGE_MARGIN + 13, y + 7, {
                    width: contentWidth() - 24,
                    lineBreak: false,
                });
            doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                .font("Helvetica-Bold")
                .fontSize(10)
                .text(cleanVal, PAGE_MARGIN + 13, y + 20, {
                    width: contentWidth() - 24,
                });
            doc.restore();
            doc.y = y + boxH + 10;
        }
    }

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        drawPageHeader(doc, spec, logoBuffer, i === range.start);
        drawPageFooter(
            doc,
            generatedLabel,
            spec.referenceId,
            i - range.start + 1,
            range.count
        );
    }

    doc.end();
    return bufferPromise;
}

export async function generateSimplePdf(title: string, lines: PdfLine[]): Promise<Buffer> {
    const bodyText = lines.map((l) => l.text).join("\n");
    return generateNexoraPdf({
        title,
        sections: [{ type: "paragraph", title: "Document Details", text: bodyText }],
    });
}
