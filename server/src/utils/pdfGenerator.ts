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
    orientation?: "portrait" | "landscape";
    generatedAt?: Date | string;
    sections: NexoraPdfSection[];
}

function sanitizePdfText(input: unknown): string {
    return String(input ?? "")
        .replace(/₹/g, "INR ")
        .replace(/[—–]/g, "-")
        .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, " ");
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

const PAGE_MARGIN = 44;
const HEADER_HEIGHT = 70;
const FOOTER_HEIGHT = 36;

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

function drawPageHeader(
    doc: PDFKit.PDFDocument,
    spec: NexoraPdfDocumentSpec,
    logoBuffer: Buffer | null,
    isFirstPage: boolean
) {
    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - PAGE_MARGIN * 2;
    const topY = 24;

    doc.save();
    doc.rect(PAGE_MARGIN, topY, contentWidth, 4).fill(NEXORA_PDF_COLORS.forestGreen);
    doc.rect(PAGE_MARGIN + contentWidth * 0.72, topY, contentWidth * 0.28, 4).fill(
        NEXORA_PDF_COLORS.terracotta
    );

    const logoY = topY + 10;
    const logoSize = 32;
    if (logoBuffer) {
        doc.image(logoBuffer, PAGE_MARGIN, logoY, { fit: [logoSize, logoSize] });
    } else {
        drawVectorFallbackLogo(doc, PAGE_MARGIN, logoY, logoSize);
    }

    const textX = PAGE_MARGIN + logoSize + 10;
    const textWidth = contentWidth - logoSize - 10 - (spec.referenceId ? 135 : 0);

    doc.fillColor(NEXORA_PDF_COLORS.forestGreen)
        .font("Helvetica-Bold")
        .fontSize(isFirstPage ? 13 : 10.5)
        .text(sanitizePdfText(spec.title), textX, logoY + 1, {
            width: textWidth,
            ellipsis: true,
            lineBreak: false,
        });

    const subText = spec.subtitle
        ? sanitizePdfText(spec.subtitle)
        : "NEXORA Self-Hosted Operations Document";
    doc.fillColor(NEXORA_PDF_COLORS.mutedText)
        .font("Helvetica")
        .fontSize(8.5)
        .text(subText, textX, logoY + (isFirstPage ? 18 : 15), {
            width: textWidth,
            ellipsis: true,
            lineBreak: false,
        });

    if (spec.referenceId) {
        const badgeWidth = 128;
        const badgeX = pageWidth - PAGE_MARGIN - badgeWidth;
        doc.roundedRect(badgeX, logoY + 2, badgeWidth, 22, 4)
            .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
        doc.fillColor(NEXORA_PDF_COLORS.charcoal)
            .font("Helvetica-Bold")
            .fontSize(8)
            .text(sanitizePdfText(spec.referenceId), badgeX + 6, logoY + 9, {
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
    doc.restore();
}

function drawPageWatermark(doc: PDFKit.PDFDocument) {
    const centerX = doc.page.width / 2;
    const centerY = doc.page.height / 2;
    doc.save();
    doc.opacity(0.06);
    doc.translate(centerX, centerY);
    doc.rotate(-35);
    doc.fillColor(NEXORA_PDF_COLORS.forestGreen)
        .font("Helvetica-Bold")
        .fontSize(64)
        .text("NEXORA", -150, -30, { width: 300, align: "center", lineBreak: false });
    doc.restore();
}

function drawPageFooter(
    doc: PDFKit.PDFDocument,
    generatedLabel: string,
    pageNum: number,
    totalPages: number
) {
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - PAGE_MARGIN * 2;
    const footerLineY = pageHeight - FOOTER_HEIGHT - 6;
    const footerTextY = footerLineY + 8;

    doc.save();
    doc.moveTo(PAGE_MARGIN, footerLineY)
        .lineTo(pageWidth - PAGE_MARGIN, footerLineY)
        .lineWidth(0.75)
        .stroke(NEXORA_PDF_COLORS.warmBeige);

    doc.fillColor(NEXORA_PDF_COLORS.mutedText)
        .font("Helvetica")
        .fontSize(8)
        .text(`Generated: ${generatedLabel} | NEXORA`, PAGE_MARGIN, footerTextY, {
            width: contentWidth * 0.7,
            align: "left",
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
    doc.restore();
}

export async function generateNexoraPdf(
    spec: NexoraPdfDocumentSpec
): Promise<Buffer> {
    const logoBuffer = resolveNexoraLogoBuffer();
    const orientation = spec.orientation || "portrait";
    const generatedDate = spec.generatedAt ? new Date(spec.generatedAt) : new Date();
    const generatedLabel = Number.isNaN(generatedDate.getTime())
        ? String(spec.generatedAt || "")
        : `${generatedDate.toISOString().slice(0, 19).replace("T", " ")} UTC`;

    const doc = new PDFDocument({
        size: "A4",
        layout: orientation,
        margins: {
            top: 24 + HEADER_HEIGHT,
            bottom: FOOTER_HEIGHT + 14,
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

    const chunks: Buffer[] = [];
    const bufferPromise = new Promise<Buffer>((resolve, reject) => {
        doc.on("data", (chunk: Buffer) => chunks.push(chunk));
        doc.on("end", () => resolve(Buffer.concat(chunks)));
        doc.on("error", reject);
    });

    const contentWidth = () => doc.page.width - PAGE_MARGIN * 2;
    const maxBodyY = () => doc.page.height - FOOTER_HEIGHT - 16;
    const startBodyY = 24 + HEADER_HEIGHT;

    const ensureSpace = (neededHeight: number) => {
        if (doc.y + neededHeight > maxBodyY()) {
            doc.addPage();
            doc.y = startBodyY;
        }
    };

    const drawSectionHeading = (heading: string) => {
        ensureSpace(28);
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

    doc.y = startBodyY;

    for (const section of spec.sections) {
        if (section.type === "keyValue") {
            drawSectionHeading(section.title);
            if (section.items.length === 0) {
                ensureSpace(24);
                doc.fillColor(NEXORA_PDF_COLORS.mutedText)
                    .font("Helvetica")
                    .fontSize(9)
                    .text("No details available.", PAGE_MARGIN, doc.y);
                doc.y += 16;
                continue;
            }

            const gap = 10;
            const colW = (contentWidth() - gap) / 2;
            for (let i = 0; i < section.items.length; i += 2) {
                const leftItem = section.items[i];
                const rightItem = section.items[i + 1];

                const calcCardHeight = (item: NexoraPdfKeyValueItem) => {
                    doc.font("Helvetica").fontSize(9);
                    const valH = doc.heightOfString(sanitizePdfText(item.value || "-"), {
                        width: colW - 16,
                    });
                    return Math.max(32, 18 + valH + 8);
                };

                const rowH = Math.max(
                    calcCardHeight(leftItem),
                    rightItem ? calcCardHeight(rightItem) : 0
                );
                ensureSpace(rowH + 6);
                const rowY = doc.y;

                const renderCard = (item: NexoraPdfKeyValueItem, x: number) => {
                    doc.save();
                    doc.roundedRect(x, rowY, colW, rowH, 4)
                        .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
                    doc.fillColor(NEXORA_PDF_COLORS.mutedText)
                        .font("Helvetica-Bold")
                        .fontSize(7.5)
                        .text(sanitizePdfText(item.label).toUpperCase(), x + 8, rowY + 6, {
                            width: colW - 16,
                            lineBreak: false,
                            ellipsis: true,
                        });
                    doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                        .font("Helvetica")
                        .fontSize(9)
                        .text(sanitizePdfText(item.value || "-"), x + 8, rowY + 17, {
                            width: colW - 16,
                        });
                    doc.restore();
                };

                renderCard(leftItem, PAGE_MARGIN);
                if (rightItem) {
                    renderCard(rightItem, PAGE_MARGIN + colW + gap);
                }
                doc.y = rowY + rowH + 6;
            }
            doc.y += 6;
        } else if (section.type === "table") {
            drawSectionHeading(section.title);
            const totalW = contentWidth();
            const totalWeight = section.columns.reduce(
                (acc, c) => acc + (c.widthWeight || 1),
                0
            );
            const colWidths = section.columns.map(
                (c) => ((c.widthWeight || 1) / (totalWeight || 1)) * totalW
            );

            const drawTableHeader = () => {
                const headerH = 24;
                ensureSpace(headerH + 18);
                const y = doc.y;
                doc.save();
                doc.rect(PAGE_MARGIN, y, totalW, headerH).fill(NEXORA_PDF_COLORS.forestGreen);
                let x = PAGE_MARGIN;
                section.columns.forEach((col, idx) => {
                    doc.fillColor(NEXORA_PDF_COLORS.white)
                        .font("Helvetica-Bold")
                        .fontSize(8.5)
                        .text(sanitizePdfText(col.header), x + 6, y + 7, {
                            width: Math.max(12, colWidths[idx] - 12),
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

            if (section.rows.length === 0) {
                ensureSpace(28);
                const emptyY = doc.y;
                doc.save();
                doc.rect(PAGE_MARGIN, emptyY, totalW, 24)
                    .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
                doc.fillColor(NEXORA_PDF_COLORS.mutedText)
                    .font("Helvetica")
                    .fontSize(8.5)
                    .text(
                        sanitizePdfText(section.emptyMessage || "No records available."),
                        PAGE_MARGIN + 8,
                        emptyY + 7,
                        { width: totalW - 16, align: "center" }
                    );
                doc.restore();
                doc.y = emptyY + 34;
                continue;
            }

            section.rows.forEach((row, rowIndex) => {
                doc.font("Helvetica").fontSize(8.5);
                let maxCellH = 14;
                section.columns.forEach((_, idx) => {
                    const cellText = sanitizePdfText(row[idx] ?? "");
                    const h = doc.heightOfString(cellText, {
                        width: Math.max(12, colWidths[idx] - 12),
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
                const bgColor =
                    rowIndex % 2 === 0 ? NEXORA_PDF_COLORS.white : NEXORA_PDF_COLORS.cream;
                doc.save();
                doc.rect(PAGE_MARGIN, y, totalW, rowH)
                    .fillAndStroke(bgColor, NEXORA_PDF_COLORS.warmBeige);

                let x = PAGE_MARGIN;
                section.columns.forEach((col, idx) => {
                    doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                        .font("Helvetica")
                        .fontSize(8.5)
                        .text(sanitizePdfText(row[idx] ?? ""), x + 6, y + 5, {
                            width: Math.max(12, colWidths[idx] - 12),
                            align: col.align || "left",
                        });
                    x += colWidths[idx];
                });
                doc.restore();
                doc.y = y + rowH;
            });

            doc.y += 10;
        } else if (section.type === "paragraph") {
            drawSectionHeading(section.title);
            const cleanText = sanitizePdfText(section.text || "-");
            doc.font("Helvetica").fontSize(9);
            const textH = doc.heightOfString(cleanText, { width: contentWidth() - 16 });
            const boxH = Math.max(28, textH + 14);
            ensureSpace(boxH + 6);
            const y = doc.y;
            doc.save();
            doc.roundedRect(PAGE_MARGIN, y, contentWidth(), boxH, 4)
                .fillAndStroke(NEXORA_PDF_COLORS.cream, NEXORA_PDF_COLORS.warmBeige);
            doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                .font("Helvetica")
                .fontSize(9)
                .text(cleanText, PAGE_MARGIN + 8, y + 7, {
                    width: contentWidth() - 16,
                });
            doc.restore();
            doc.y = y + boxH + 10;
        } else if (section.type === "callout") {
            const cleanVal = sanitizePdfText(section.value);
            doc.font("Helvetica-Bold").fontSize(10);
            const valH = doc.heightOfString(cleanVal, { width: contentWidth() - 20 });
            const boxH = Math.max(36, 16 + valH + 10);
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
                .text(sanitizePdfText(section.label).toUpperCase(), PAGE_MARGIN + 12, y + 7, {
                    width: contentWidth() - 20,
                    lineBreak: false,
                });
            doc.fillColor(NEXORA_PDF_COLORS.charcoal)
                .font("Helvetica-Bold")
                .fontSize(10)
                .text(cleanVal, PAGE_MARGIN + 12, y + 19, {
                    width: contentWidth() - 20,
                });
            doc.restore();
            doc.y = y + boxH + 10;
        }
    }

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        drawPageWatermark(doc);
        drawPageHeader(doc, spec, logoBuffer, i === range.start);
        drawPageFooter(doc, generatedLabel, i - range.start + 1, range.count);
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
