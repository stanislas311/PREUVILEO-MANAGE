import { describe, expect, it } from 'vitest';
import { hasDuplicatePayment, planRentAllocation } from '../src/services/paymentLogic.js';
import { amountInFrenchWords } from '../src/services/moneyWords.js';

const twoMonths = [
  { id: 1, month: 1, year: 2026, amount: 80_000, paid_amount: 0 },
  { id: 2, month: 2, year: 2026, amount: 80_000, paid_amount: 0 },
];

describe('rent payment allocation', () => {
  it('allocates partial payments and their later complement to the same due date', () => {
    const first = planRentAllocation(50_000, twoMonths);
    expect(first).toEqual({
      allocations: [{ dueDateId: 1, month: 1, year: 2026, amount: 50_000 }],
      advanceAmount: 0,
    });

    const complement = planRentAllocation(30_000, [
      { ...twoMonths[0], paid_amount: 50_000 },
      twoMonths[1],
    ]);
    expect(complement).toEqual({
      allocations: [{ dueDateId: 1, month: 1, year: 2026, amount: 30_000 }],
      advanceAmount: 0,
    });
  });

  it('allocates two months in order and records excess as advance', () => {
    expect(planRentAllocation(170_000, twoMonths)).toEqual({
      allocations: [
        { dueDateId: 1, month: 1, year: 2026, amount: 80_000 },
        { dueDateId: 2, month: 2, year: 2026, amount: 80_000 },
      ],
      advanceAmount: 10_000,
    });
  });

  it('detects duplicate amount/date pairs unless confirmed by the route', () => {
    expect(hasDuplicatePayment([{ amount: 80_000, paid_on: '2026-01-05' }], 80_000, '2026-01-05')).toBe(true);
    expect(hasDuplicatePayment([{ amount: 80_000, paid_on: '2026-01-05' }], 80_000, '2026-01-06')).toBe(false);
  });

  it('converts receipt amounts to French words', () => {
    expect(amountInFrenchWords(80_000)).toBe('quatre-vingt mille francs CFA');
    expect(amountInFrenchWords(170_000)).toBe('cent soixante-dix mille francs CFA');
  });
});
