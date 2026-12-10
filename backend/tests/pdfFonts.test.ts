import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import PDFDocument from 'pdfkit';
import pdfParse from 'pdf-parse';

const FONT_DIRECTORY = resolve(process.cwd(), 'backend', 'assets', 'fonts');
const FONT_FILE = resolve(FONT_DIRECTORY, 'SourceSans3-Regular.ttf');

const SAMPLE = 'é è à ç œ « » 240\u202F000 FCFA';

function renderPdf(): Promise<Buffer> {
  return new Promise((resolveBuffer, reject) => {
    const document = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => resolveBuffer(Buffer.concat(chunks)));
    document.on('error', reject);

    document.registerFont('SourceSans3', FONT_FILE);
    document.font('SourceSans3').fontSize(12).text(SAMPLE);
    document.end();
  });
}

describe('PDF font rendering', () => {
  it('embeds Source Sans 3 and keeps French characters in the PDF text', async () => {
    const font = await readFile(FONT_FILE);
    expect(font.length).toBeGreaterThan(0);

    const pdf = await renderPdf();
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');

    const parsed = await pdfParse(new Uint8Array(pdf), { version: 'v2.0.550' });
    expect(parsed.text).toContain('é è à ç œ « » 240\u202F000 FCFA');
  });
});
