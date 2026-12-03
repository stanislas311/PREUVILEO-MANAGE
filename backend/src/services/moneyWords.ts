const SMALL = [
  'zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
  'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize',
];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

function underHundred(value: number): string {
  if (value < 17) return SMALL[value];
  if (value < 20) return `dix-${SMALL[value - 10]}`;
  if (value < 70) {
    const tens = Math.floor(value / 10);
    const unit = value % 10;
    return unit === 0 ? TENS[tens] : `${TENS[tens]}${unit === 1 ? ' et un' : `-${SMALL[unit]}`}`;
  }
  if (value < 80) {
    const remainder = value - 60;
    return remainder === 11 ? 'soixante et onze' : `soixante-${underHundred(remainder)}`;
  }
  const remainder = value - 80;
  return remainder === 0
    ? 'quatre-vingts'
    : `quatre-vingt${remainder === 1 ? '-un' : `-${underHundred(remainder)}`}`;
}

function underThousand(value: number): string {
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  if (hundreds === 0) return underHundred(remainder);
  const prefix = hundreds === 1 ? 'cent' : `${SMALL[hundreds]} cent${remainder === 0 ? 's' : ''}`;
  return remainder === 0 ? prefix : `${prefix} ${underHundred(remainder)}`;
}

function integerToWords(value: number): string {
  if (value < 1000) return underThousand(value);
  const groups = [
    { divisor: 1_000_000_000, label: 'milliard' },
    { divisor: 1_000_000, label: 'million' },
    { divisor: 1000, label: 'mille' },
  ];
  for (const { divisor, label } of groups) {
    if (value >= divisor) {
      const count = Math.floor(value / divisor);
      const remainder = value % divisor;
      const countWords = integerToWords(count);
      const prefixWords = label === 'mille' ? countWords.replace(/quatre-vingts$/, 'quatre-vingt') : countWords;
      const prefix = label === 'mille' && count === 1 ? '' : `${prefixWords} `;
      const suffix = label === 'mille' ? label : `${label}${count > 1 ? 's' : ''}`;
      return `${prefix}${suffix}${remainder ? ` ${integerToWords(remainder)}` : ''}`.trim();
    }
  }
  return '';
}

export function amountInFrenchWords(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 999_999_999_999) {
    throw new RangeError('Amount must be an integer between 0 and 999999999999.');
  }
  return `${integerToWords(amount)} francs CFA`;
}
