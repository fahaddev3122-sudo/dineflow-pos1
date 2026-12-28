// Order arithmetic. MUST stay identical to public.create_order in 0003_functions.sql.
import { mulDiv } from '@/lib/utils/money';

export interface CalcLine { unit_price_minor: number; qty_milli: number; discount_minor: number; tax_bp: number }
export interface Totals {
  lines: { gross: number; net: number; tax: number }[];
  subtotal: number; discount: number; tax: number; service: number; total: number;
}
export const lineGross = (l: Pick<CalcLine, 'unit_price_minor' | 'qty_milli'>) => mulDiv(l.unit_price_minor, l.qty_milli, 1000);

export function calculate(lines: CalcLine[], orderDiscount = 0, serviceBp = 0): Totals {
  const bases = lines.map((l) => {
    const gross = lineGross(l);
    return { gross, after: gross - Math.min(Math.max(l.discount_minor, 0), gross), bp: l.tax_bp };
  });
  const subtotal = bases.reduce((s, b) => s + b.after, 0);
  const discount = Math.min(Math.max(orderDiscount, 0), subtotal);
  let cum = 0, prev = 0, tax = 0;
  const out = bases.map((b) => {
    cum += b.after;
    const alloc = subtotal > 0 ? mulDiv(discount, cum, subtotal) : 0;
    const net = b.after - (alloc - prev);
    prev = alloc;
    const t = mulDiv(net, b.bp, 10000);
    tax += t;
    return { gross: b.gross, net, tax: t };
  });
  const service = mulDiv(subtotal - discount, serviceBp, 10000);
  return { lines: out, subtotal, discount, tax, service, total: subtotal - discount + tax + service };
}
export const percentOf = (amount: number, bp: number) => mulDiv(amount, bp, 10000);

/** Split a total into n payments that add up exactly. */
export function splitEvenly(total: number, n: number): number[] {
  const base = Math.floor(total / n), rem = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}
