const UNITES = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'];
const DIZAINES = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];

function convertUnder100(value: number, beforeMille = false): string {
  if (value < 10) return UNITES[value];
  if (value === 10) return 'dix';
  if (value === 11) return 'onze';
  if (value === 12) return 'douze';
  if (value === 13) return 'treize';
  if (value === 14) return 'quatorze';
  if (value === 15) return 'quinze';
  if (value === 16) return 'seize';
  if (value < 20) return `dix-${UNITES[value - 10]}`;

  const dizaine = Math.floor(value / 10);
  const unite = value % 10;
  if (dizaine === 7) {
    if (unite === 1) return 'soixante-et-onze';
    return `soixante-${convertUnder100(10 + unite)}`;
  }
  if (dizaine === 8) {
    if (unite === 0) return beforeMille ? 'quatre-vingt' : 'quatre-vingts';
    return `quatre-vingt-${UNITES[unite]}`;
  }
  if (dizaine === 9) return `quatre-vingt-${convertUnder100(10 + unite)}`;
  if (unite === 1) return `${DIZAINES[dizaine]}-et-un`;
  if (unite > 1) return `${DIZAINES[dizaine]}-${UNITES[unite]}`;
  return DIZAINES[dizaine];
}

function convertUnder1000(value: number, beforeMille = false): string {
  if (value === 0) return '';
  const centaine = Math.floor(value / 100);
  const reste = value % 100;
  let result = '';
  if (centaine === 1) {
    result = 'cent';
  } else if (centaine > 1) {
    result = `${UNITES[centaine]} cent`;
    if (reste === 0 && !beforeMille) result += 's';
  }
  if (reste > 0) {
    const resteText = convertUnder100(reste, beforeMille);
    result = result ? `${result} ${resteText}` : resteText;
  }
  return result;
}

export function numberToFrenchWords(value: number): string {
  const amount = Math.abs(Math.round(value));
  if (amount === 0) return 'zéro franc CFA';
  const millions = Math.floor(amount / 1_000_000);
  const milliers = Math.floor((amount % 1_000_000) / 1_000);
  const reste = amount % 1_000;
  const parts: string[] = [];
  if (millions > 0) {
    parts.push(millions === 1 ? 'un million' : `${convertUnder1000(millions)} millions`);
  }
  if (milliers > 0) {
    parts.push(milliers === 1 ? 'mille' : `${convertUnder1000(milliers, true)} mille`);
  }
  if (reste > 0) parts.push(convertUnder1000(reste));
  return `${parts.join(' ').trim()} ${amount > 1 ? 'francs CFA' : 'franc CFA'}`;
}
