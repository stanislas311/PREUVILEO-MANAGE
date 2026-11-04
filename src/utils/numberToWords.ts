/**
 * Conversion d'un montant entier en toutes lettres françaises (grammaire officielle)
 * avec suffixe "francs CFA".
 * Exemple : 80000 -> "quatre-vingt mille francs CFA"
 * Exemple : 495500 -> "quatre cent quatre-vingt-quinze mille cinq cents francs CFA"
 */

const UNITES = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
const DIZAINES = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];

function convertUnder100(n: number, isDirectlyBeforeMille = false): string {
  if (n < 10) return UNITES[n];
  if (n === 10) return 'dix';
  if (n === 11) return 'onze';
  if (n === 12) return 'douze';
  if (n === 13) return 'treize';
  if (n === 14) return 'quatorze';
  if (n === 15) return 'quinze';
  if (n === 16) return 'seize';
  if (n < 20) return `dix-${UNITES[n - 10]}`;

  const dizaine = Math.floor(n / 10);
  const unite = n % 10;

  if (dizaine === 7) {
    if (unite === 1) return 'soixante-et-onze';
    return `soixante-${convertUnder100(10 + unite)}`;
  }
  if (dizaine === 8) {
    if (unite === 0) return isDirectlyBeforeMille ? 'quatre-vingt' : 'quatre-vingts';
    return `quatre-vingt-${UNITES[unite]}`;
  }
  if (dizaine === 9) {
    return `quatre-vingt-${convertUnder100(10 + unite)}`;
  }

  if (unite === 1) {
    return `${DIZAINES[dizaine]}-et-un`;
  }
  if (unite > 1) {
    return `${DIZAINES[dizaine]}-${UNITES[unite]}`;
  }
  return DIZAINES[dizaine];
}

function convertUnder1000(n: number, isDirectlyBeforeMille = false): string {
  if (n === 0) return '';
  const centaine = Math.floor(n / 100);
  const reste = n % 100;

  let str = '';
  if (centaine === 1) {
    str = 'cent';
  } else if (centaine > 1) {
    str = `${UNITES[centaine]} cent`;
    if (reste === 0 && !isDirectlyBeforeMille) str += 's';
  }

  if (reste > 0) {
    const resteStr = convertUnder100(reste, isDirectlyBeforeMille);
    str = str ? `${str} ${resteStr}` : resteStr;
  }
  return str;
}

export function numberToFrenchWords(nombre: number): string {
  const n = Math.abs(Math.round(nombre));
  if (n === 0) return 'zéro franc CFA';

  const millions = Math.floor(n / 1_000_000);
  const milliers = Math.floor((n % 1_000_000) / 1_000);
  const reste = n % 1_000;

  const parts: string[] = [];

  if (millions > 0) {
    if (millions === 1) {
      parts.push('un million');
    } else {
      parts.push(`${convertUnder1000(millions)} millions`);
    }
  }

  if (milliers > 0) {
    if (milliers === 1) {
      parts.push('mille');
    } else {
      parts.push(`${convertUnder1000(milliers, true)} mille`);
    }
  }

  if (reste > 0) {
    parts.push(convertUnder1000(reste, false));
  }

  const texte = parts.join(' ').trim();
  const devise = n > 1 ? 'francs CFA' : 'franc CFA';
  return `${texte} ${devise}`;
}
