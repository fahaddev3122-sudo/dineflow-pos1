// Money is always an integer count of minor units (paisa). Floating point is never used for sums.
/** round-half-up of (a*b)/d for non-negative integers, exact via BigInt */
export function mulDiv(a: number, b: number, d: number): number {
  const n = BigInt(a) * BigInt(b), dd = BigInt(d);
  return Number((2n * n + dd) / (2n * dd));
}
/** "1,234.50" or "1234.5" -> 123450. Returns null for anything that is not a plain non-negative amount. */
export function toMinor(input: string | number): number | null {
  const s = String(input).replace(/,/g, '').trim();
  const m = /^(\d{1,12})(?:\.(\d{0,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}
export const fromMinor = (v: number) => {
  const a = Math.abs(Math.round(v));
  return `${v < 0 ? '-' : ''}${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
};
export function formatMoney(minor: number, currency = 'PKR') {
  const [int, dec] = fromMinor(minor).split('.');
  return `${currency} ${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${dec === '00' ? '' : '.' + dec}`;
}
/** percent text "16" or "16.5" -> basis points */
export const toBp = (s: string | number) => toMinor(s);
