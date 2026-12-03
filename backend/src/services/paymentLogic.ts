export interface DueBalance {
  id: number;
  month: number;
  year: number;
  amount: number;
  paid_amount: number;
}

export interface RentAllocation {
  dueDateId: number;
  month: number;
  year: number;
  amount: number;
}

export function planRentAllocation(amount: number, dues: DueBalance[]): {
  allocations: RentAllocation[];
  advanceAmount: number;
} {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new RangeError('Payment amount must be a positive safe integer.');
  }
  let remaining = amount;
  const allocations: RentAllocation[] = [];
  for (const due of dues) {
    const balance = due.amount - due.paid_amount;
    if (balance <= 0 || remaining === 0) continue;
    const allocation = Math.min(remaining, balance);
    allocations.push({
      dueDateId: due.id,
      month: due.month,
      year: due.year,
      amount: allocation,
    });
    remaining -= allocation;
  }
  return { allocations, advanceAmount: remaining };
}

export function hasDuplicatePayment(
  existing: Array<{ amount: number; paid_on: string }>,
  amount: number,
  paidOn: string,
): boolean {
  const normalizeDate = (value: unknown): string =>
    value instanceof Date
      ? value.toISOString().slice(0, 10)
      : String(value).slice(0, 10);
  return existing.some((payment) =>
    Number(payment.amount) === Number(amount)
    && normalizeDate(payment.paid_on) === normalizeDate(paidOn),
  );
}
