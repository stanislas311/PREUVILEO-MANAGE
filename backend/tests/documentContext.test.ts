import { describe, expect, it } from 'vitest';
import { fillDocumentTemplate } from '../src/services/documentContext.js';
import { numberToFrenchWords } from '../src/services/numberToWords.js';

describe('document template values', () => {
  it('replaces known fields and keeps unknown placeholders visible', () => {
    const output = fillDocumentTemplate(
      '<p>{{locatairePrenom}} {{locataireNom}} doit {{montantTotalDu}} FCFA.</p><p>{{champInconnu}}</p>',
      {
        locatairePrenom: 'Awa',
        locataireNom: 'Koffi',
        montantTotalDu: '240 000',
      },
    );

    expect(output).toContain('Awa Koffi doit 240 000 FCFA.');
    expect(output).toContain('{{champInconnu}}');
  });

  it('writes CFA amounts in French words', () => {
    expect(numberToFrenchWords(0)).toBe('zéro franc CFA');
    expect(numberToFrenchWords(1)).toBe('un franc CFA');
    expect(numberToFrenchWords(240_000)).toBe('deux cent quarante mille francs CFA');
    expect(numberToFrenchWords(1_000_000)).toBe('un million francs CFA');
  });
});
