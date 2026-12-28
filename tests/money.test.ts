import { describe, expect, it } from 'vitest';
import { calculate, splitEvenly } from '@/lib/database/calc';
import { formatMoney, fromMinor, mulDiv, toMinor } from '@/lib/utils/money';
import { range } from '@/lib/utils/dates';
import { csvText } from '@/lib/utils/export';

describe('money', () => {
  it('parses without floating point error', () => {
    expect(toMinor('0.1')! + toMinor('0.2')!).toBe(30);
    expect(toMinor('1,234.5')).toBe(123450);
    expect(toMinor('-5')).toBeNull();
    expect(toMinor('1.005')).toBeNull();
    expect(fromMinor(-105)).toBe('-1.05');
    expect(formatMoney(123456700)).toBe('PKR 1,234,567');
  });
  it('rounds half up', () => { expect(mulDiv(5, 1, 10)).toBe(1); expect(mulDiv(14999, 1, 10000)).toBe(1); });
});
describe('order totals', () => {
  const burger = { unit_price_minor: 45000, qty_milli: 2000, discount_minor: 0, tax_bp: 1600 };
  it('matches the database test case', () => {
    const t = calculate([burger], 10000, 500);
    expect([t.subtotal, t.discount, t.tax, t.service, t.total]).toEqual([90000, 10000, 12800, 4000, 96800]);
  });
  it('handles weighed items and line discounts', () => {
    const t = calculate([{ unit_price_minor: 19999, qty_milli: 1250, discount_minor: 999, tax_bp: 0 }]);
    expect(t.total).toBe(24999 - 999);
  });
  it('allocates an order discount exactly across lines', () => {
    const line = { unit_price_minor: 3333, qty_milli: 1000, discount_minor: 0, tax_bp: 0 };
    const t = calculate([line, line, line], 1000);
    expect(t.lines.reduce((s, l) => s + l.net, 0)).toBe(9999 - 1000);
  });
  it('never goes negative', () => expect(calculate([burger], 10_000_000).total).toBe(0));
  it('splits payments to the exact total', () => expect(splitEvenly(1000, 3)).toEqual([334, 333, 333]));
});
describe('helpers', () => {
  it('computes week ranges from Monday', () => expect(range('week', '2026-01-01')).toEqual(['2025-12-29', '2026-01-01']));
  it('neutralises CSV formulas', () => expect(csvText(['a'], [['=1+1']])).toContain("'=1+1"));
});
