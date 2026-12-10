import { describe, expect, it } from 'vitest';
import { AGENCY_LOGO_SOURCE, sanitizeDocumentHtml } from '../src/services/documentHtml.js';

describe('document HTML sanitization', () => {
  it('keeps the allowed document structure', () => {
    const output = sanitizeDocumentHtml(
      '<h2>Titre</h2><p>Texte <strong>gras</strong> <em>italique</em> <u>souligné</u></p>'
      + '<ul><li>Un</li></ul><ol start="2"><li>Deux</li></ol>'
      + '<table><thead><tr><th colspan="2">Colonne</th></tr></thead><tbody><tr><td>Valeur</td></tr></tbody></table>'
      + '<hr data-page-break="true">',
    );

    expect(output).toContain('<h2>Titre</h2>');
    expect(output).toContain('<strong>gras</strong>');
    expect(output).toContain('<em>italique</em>');
    expect(output).toContain('<u>souligné</u>');
    expect(output).toContain('<ul><li>Un</li></ul>');
    expect(output).toContain('<ol start="2"><li>Deux</li></ol>');
    expect(output).toContain('<th colspan="2">Colonne</th>');
    expect(output).toContain('<hr data-page-break="true"');
  });

  it('removes scripts, iframes and event attributes', () => {
    const output = sanitizeDocumentHtml(
      '<p onclick="alert(1)">Texte</p><script>alert(1)</script>'
      + '<iframe src="https://exemple.test"></iframe><img src="x" onerror="alert(1)">',
    );

    expect(output).not.toContain('<script');
    expect(output).not.toContain('alert(1)');
    expect(output).not.toContain('<iframe');
    expect(output).not.toContain('onclick');
    expect(output).not.toContain('onerror');
  });

  it('removes style, class and identifier attributes', () => {
    const output = sanitizeDocumentHtml(
      '<p style="color:red" class="danger" id="secret">Texte</p><table style="width:100%"><tr><td class="cell">Valeur</td></tr></table>',
    );

    expect(output).not.toContain('style=');
    expect(output).not.toContain('class=');
    expect(output).not.toContain('id=');
    expect(output).toContain('<p>Texte</p>');
  });

  it('removes javascript, data and external image sources', () => {
    const output = sanitizeDocumentHtml(
      '<a href="javascript:alert(1)">Lien</a>'
      + '<a href="data:text/html;base64,PHNjcmlwdD4=">Donnée</a>'
      + '<a href="https://exemple.test" target="_blank">Externe</a>'
      + '<img src="https://exemple.test/logo.png" alt="Logo">',
    );

    expect(output).not.toContain('javascript:');
    expect(output).not.toContain('data:');
    expect(output).not.toContain('https://exemple.test/logo.png');
    expect(output).toContain('href="https://exemple.test"');
    expect(output).toContain('rel="noopener noreferrer"');
    expect(output).toContain('<a>Lien</a>');
  });

  it('keeps only the agency logo image', () => {
    const output = sanitizeDocumentHtml(
      '<p><img src="/api/settings/logo" alt="Logo de l\'agence"></p>'
      + '<p><img src="/api/settings/logo?autre=1"></p>'
      + '<p><img src="/api/settings/autrelogo"></p>',
    );

    expect(output).toContain(`src="${AGENCY_LOGO_SOURCE}"`);
    expect(output).toContain('alt="Logo de l\'agence"');
    expect(output.match(/<img/g)).toHaveLength(1);
    expect(output.match(/src=/g)).toHaveLength(1);
  });

  it('repairs malformed nested tags without keeping executable content', () => {
    const output = sanitizeDocumentHtml(
      '<p><strong>Texte<script>alert(1)</script><em>suite</p></strong>'
      + '<ul><li>Un<li>Deux</ul><p onmouseover="alert(1)">Fin',
    );

    expect(output).not.toContain('<script');
    expect(output).not.toContain('alert(1)');
    expect(output).not.toContain('onmouseover');
    expect(output).toContain('<strong>Texte');
    expect(output).toContain('<em>suite');
    expect(output).toContain('<li>Un</li>');
    expect(output).toContain('<li>Deux</li>');
  });

  it('refuses oversized content', () => {
    expect(() => sanitizeDocumentHtml('x'.repeat(200_001))).toThrow('trop long');
  });
});
