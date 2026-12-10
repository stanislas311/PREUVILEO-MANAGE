import { unzipSync, strFromU8 } from 'fflate';
import pdfParse from 'pdf-parse';
import { describe, expect, it } from 'vitest';
import type { DocumentBranding } from '../src/services/documentBranding.js';
import { renderDocumentDocx } from '../src/services/documentDocx.js';
import { renderDocumentPdf } from '../src/services/documentPdf.js';

const branding: DocumentBranding = {
  nomAgence: 'AGENCE PREUVILEO',
  adresseAgence: '12 rue des Jardins',
  ville: 'Abidjan',
  telephone: '01 02 03 04 05',
  email: 'contact@preuvileo.test',
  cc: 'CC-123',
  rccm: 'RCCM-456',
  logo: null,
};

const html = '<h1>BAIL D’HABITATION</h1>'
  + '<p>Le loyer mensuel est de <strong>240 000 FCFA</strong>.</p>'
  + '<table><thead><tr><th>Période</th><th>Reste dû</th></tr></thead>'
  + '<tbody><tr><td>01/2026</td><td>240 000 FCFA</td></tr></tbody></table>'
  + '<hr data-page-break="true"><p>Texte après saut de page.</p>';

describe('document renderers', () => {
  it('produces a readable PDF with the heading, amount and table', async () => {
    const pdf = await renderDocumentPdf(html, branding);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');

    const parsed = await pdfParse(new Uint8Array(pdf), { version: 'v2.0.550' });
    expect(parsed.text).toContain('BAIL');
    expect(parsed.text).toContain('240 000 FCFA');
    expect(parsed.text).toContain('Texte après saut de page.');
  });

  it('produces a valid DOCX archive with the document text and table', async () => {
    const docx = await renderDocumentDocx(html, branding);
    expect(docx.subarray(0, 2).toString('ascii')).toBe('PK');

    const archive = unzipSync(new Uint8Array(docx));
    expect(archive['[Content_Types].xml']).toBeTruthy();
    const documentXml = strFromU8(archive['word/document.xml']);
    expect(documentXml).toContain('BAIL D’HABITATION');
    expect(documentXml).toContain('240 000 FCFA');
    expect(documentXml).toContain('Reste dû');
  });
});
