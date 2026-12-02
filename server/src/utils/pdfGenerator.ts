/**
 * Lightweight, zero-dependency PDF 1.4 document generator for NEXORA
 * Manpower Service Agreements and Verified Worker Wage Slips.
 */

function escapePdfText(input: string): string {
    return input
        .replace(/[^\x20-\x7E]/g, (ch) => {
            if (ch === "₹") return "INR ";
            if (ch === "—") return "-";
            return " ";
        })
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)");
}

export interface PdfLine {
    text: string;
    bold?: boolean;
    size?: number;
}

export function generateSimplePdf(title: string, lines: PdfLine[]): Buffer {
    const pages: PdfLine[][] = [];
    let currentPage: PdfLine[] = [
        { text: "NEXORA SERVICES & MANPOWER", bold: true, size: 14 },
        { text: title, bold: true, size: 12 },
        { text: "--------------------------------------------------------------------------------", size: 9 },
    ];

    for (const line of lines) {
        if (currentPage.length >= 44) {
            pages.push(currentPage);
            currentPage = [];
        }
        currentPage.push(line);
    }
    if (currentPage.length > 0) {
        pages.push(currentPage);
    }

    const objects: string[] = [];
    // 1: Catalog, 2: Pages, 3: Regular Font, 4: Bold Font
    const pageObjIds: number[] = [];
    const contentObjIds: number[] = [];

    let nextObjId = 5;
    for (let i = 0; i < pages.length; i++) {
        pageObjIds.push(nextObjId++);
        contentObjIds.push(nextObjId++);
    }

    objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    objects.push(
        `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>\nendobj\n`
    );
    objects.push(
        "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
    );
    objects.push(
        "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n"
    );

    for (let i = 0; i < pages.length; i++) {
        const pageId = pageObjIds[i];
        const contentId = contentObjIds[i];
        const pageLines = pages[i];

        let streamBody = "BT\n";
        let y = 760;
        for (const line of pageLines) {
            const fontKey = line.bold ? "/F2" : "/F1";
            const fontSize = line.size || 10;
            streamBody += `${fontKey} ${fontSize} Tf\n1 0 0 1 48 ${y} Tm\n(${escapePdfText(line.text)}) Tj\n`;
            y -= fontSize + 6;
        }
        streamBody += "ET\n";

        objects.push(
            `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
        );
        objects.push(
            `${contentId} 0 obj\n<< /Length ${Buffer.byteLength(streamBody, "utf8")} >>\nstream\n${streamBody}endstream\nendobj\n`
        );
    }

    let pdf = "%PDF-1.4\n";
    const offsets: number[] = [0];
    for (const obj of objects) {
        offsets.push(Buffer.byteLength(pdf, "utf8"));
        pdf += obj;
    }

    const xrefStart = Buffer.byteLength(pdf, "utf8");
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i++) {
        pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

    return Buffer.from(pdf, "utf8");
}
