import { resolve } from 'node:path';
import PDFDocument from 'pdfkit';
import type { DocumentBranding } from './documentBranding.js';
import {
  htmlToDocumentBlocks,
  runsToText,
  type DocumentBlock,
  type InlineRun,
  type TableRow,
} from './documentModel.js';

const FONT_DIRECTORY = resolve(process.cwd(), 'backend', 'assets', 'fonts');
const FONTS = {
  regular: resolve(FONT_DIRECTORY, 'SourceSans3-Regular.ttf'),
  italic: resolve(FONT_DIRECTORY, 'SourceSans3-Italic.ttf'),
  bold: resolve(FONT_DIRECTORY, 'SourceSans3-Bold.ttf'),
  semibold: resolve(FONT_DIRECTORY, 'SourceSans3-SemiBold.ttf'),
};

function fontFor(run: InlineRun, heading = false): string {
  if (run.bold && run.italic) return FONTS.bold;
  if (run.bold) return heading ? FONTS.semibold : FONTS.bold;
  if (run.italic) return FONTS.italic;
  return FONTS.regular;
}

function writeRuns(
  document: PDFKit.PDFDocument,
  runs: InlineRun[],
  options: PDFKit.Mixins.TextOptions & { heading?: boolean; fontSize?: number } = {},
): void {
  const visible = runs.filter((run) => run.text.length > 0);
  if (visible.length === 0) return;
  const { heading, fontSize, ...textOptions } = options;
  if (fontSize) document.fontSize(fontSize);
  visible.forEach((run, index) => {
    document.font(fontFor(run, heading)).text(run.text, {
      ...textOptions,
      continued: index < visible.length - 1,
      underline: run.underline,
    });
  });
}

function drawHeader(document: PDFKit.PDFDocument, branding: DocumentBranding, pageNumber: number, totalPages: number): void {
  const left = 55;
  const right = document.page.width - 55;
  if (pageNumber === 0) {
    let textLeft = left;
    if (branding.logo) {
      document.image(branding.logo, left, 24, { fit: [46, 46] });
      textLeft = left + 58;
    }
    document.fillColor('#111827').font(FONTS.bold).fontSize(13).text(branding.nomAgence, textLeft, 24, {
      width: right - textLeft,
      lineBreak: false,
    });
    const contact = [
      [branding.adresseAgence, branding.ville].filter(Boolean).join(', '),
      [branding.telephone ? `Tél. ${branding.telephone}` : '', branding.email].filter(Boolean).join(' — '),
      [branding.cc ? `CC ${branding.cc}` : '', branding.rccm ? `RCCM ${branding.rccm}` : ''].filter(Boolean).join(' — '),
    ].filter(Boolean).join('\n');
    document.fillColor('#4b5563').font(FONTS.regular).fontSize(8).text(contact, textLeft, 40, {
      width: right - textLeft,
    });
  }
  document.strokeColor('#d1d5db').lineWidth(0.6).moveTo(left, 78).lineTo(right, 78).stroke();
  document.strokeColor('#d1d5db').lineWidth(0.4).moveTo(left, document.page.height - 48).lineTo(right, document.page.height - 48).stroke();
  document.fillColor('#6b7280').font(FONTS.regular).fontSize(8).text(
    `Page ${pageNumber + 1} sur ${totalPages}`,
    left,
    document.page.height - 40,
    { width: right - left, align: 'center', lineBreak: false },
  );
}

function drawTable(document: PDFKit.PDFDocument, rows: TableRow[]): void {
  const left = document.page.margins.left;
  const right = document.page.width - document.page.margins.right;
  const columns = Math.max(...rows.map((row) => row.cells.length));
  if (columns === 0) return;
  const width = (right - left) / columns;
  document.font(FONTS.regular).fontSize(9);
  for (const row of rows) {
    const texts = row.cells.map((cell) => runsToText(cell));
    const rowHeight = Math.max(
      20,
      ...texts.map((text) => document.heightOfString(text || ' ', { width: width - 8 }) + 8),
    );
    if (document.y + rowHeight > document.page.height - document.page.margins.bottom) {
      document.addPage();
    }
    const top = document.y;
    for (let index = 0; index < columns; index += 1) {
      const x = left + index * width;
      document.rect(x, top, width, rowHeight).strokeColor('#d1d5db').lineWidth(0.5).stroke();
      document.fillColor('#111827').font(row.header ? FONTS.bold : FONTS.regular).fontSize(9).text(
        texts[index] ?? '',
        x + 4,
        top + 4,
        { width: width - 8 },
      );
    }
    document.y = top + rowHeight;
  }
  document.moveDown(0.6);
}

function renderBlock(document: PDFKit.PDFDocument, block: DocumentBlock, branding: DocumentBranding): void {
  if (block.type === 'heading') {
    const sizes: Record<number, number> = { 1: 16, 2: 13, 3: 11, 4: 10 };
    document.moveDown(block.level === 1 ? 0.5 : 0.3);
    writeRuns(document, block.runs, {
      heading: true,
      fontSize: sizes[block.level],
      lineGap: 2,
    });
    document.moveDown(0.35);
    return;
  }
  if (block.type === 'paragraph') {
    writeRuns(document, block.runs, { fontSize: 10.5, lineGap: 2 });
    document.moveDown(0.55);
    return;
  }
  if (block.type === 'list') {
    block.items.forEach((item, index) => {
      const marker = block.ordered ? `${index + 1}.` : '•';
      const first = item[0] ? { ...item[0], text: `${marker} ${item[0].text}` } : { text: marker };
      writeRuns(document, [first, ...item.slice(1)], {
        fontSize: 10.5,
        lineGap: 2,
        indent: 14,
      });
      document.moveDown(0.2);
    });
    document.moveDown(0.35);
    return;
  }
  if (block.type === 'table') {
    drawTable(document, block.rows);
    return;
  }
  if (block.type === 'pageBreak') {
    document.addPage();
    return;
  }
  if (block.type === 'divider') {
    document.moveDown(0.2);
    document.strokeColor('#9ca3af').lineWidth(0.6)
      .moveTo(document.page.margins.left, document.y)
      .lineTo(document.page.width - document.page.margins.right, document.y)
      .stroke();
    document.moveDown(0.5);
    return;
  }
  if (block.type === 'image' && branding.logo) {
    document.image(branding.logo, { fit: [110, 55], align: 'center' });
    document.moveDown(0.5);
  }
}

export function renderDocumentPdf(html: string, branding: DocumentBranding): Promise<Buffer> {
  return new Promise((resolveBuffer, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      bufferPages: true,
      margins: { top: 95, bottom: 75, left: 55, right: 55 },
      info: { Title: 'Document PREUVILEO', Author: branding.nomAgence },
    });
    const chunks: Buffer[] = [];
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => resolveBuffer(Buffer.concat(chunks)));
    document.on('error', reject);

    document.registerFont('regular', FONTS.regular);
    document.registerFont('italic', FONTS.italic);
    document.registerFont('bold', FONTS.bold);
    document.registerFont('semibold', FONTS.semibold);
    document.font('regular').fillColor('#111827');

    for (const block of htmlToDocumentBlocks(html)) {
      renderBlock(document, block, branding);
    }

    const range = document.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index += 1) {
      document.switchToPage(index);
      drawHeader(document, branding, index, range.count);
    }
    document.end();
  });
}
