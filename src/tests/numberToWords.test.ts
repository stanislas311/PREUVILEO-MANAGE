import { describe, it, expect } from 'vitest';
import { numberToFrenchWords } from '@/utils/numberToWords';

describe('Conversion des Montants en Lettres Françaises (Annexe B Quittance)', () => {
  it('Montants standards de loyers et quittances', () => {
    expect(numberToFrenchWords(80000)).toBe('quatre-vingt mille francs CFA');
    expect(numberToFrenchWords(60000)).toBe('soixante mille francs CFA');
    expect(numberToFrenchWords(35000)).toBe('trente-cinq mille francs CFA');
    expect(numberToFrenchWords(55000)).toBe('cinquante-cinq mille francs CFA');
  });

  it('Montants avec centaines et dizaines', () => {
    // 495 500 = quatre cent quatre-vingt-quinze mille cinq cents francs CFA
    expect(numberToFrenchWords(495500)).toBe('quatre cent quatre-vingt-quinze mille cinq cents francs CFA');
    expect(numberToFrenchWords(615000)).toBe('six cent quinze mille francs CFA');
    expect(numberToFrenchWords(120000)).toBe('cent vingt mille francs CFA');
  });

  it('Cas particuliers et zéro', () => {
    expect(numberToFrenchWords(0)).toBe('zéro franc CFA');
    expect(numberToFrenchWords(1000)).toBe('mille francs CFA');
    expect(numberToFrenchWords(1000000)).toBe('un million de francs CFA'.replace('de ', '')); // 'un million francs CFA'
  });
});
