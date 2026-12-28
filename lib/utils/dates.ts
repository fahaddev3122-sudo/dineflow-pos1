export type Preset = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';
/** Today's calendar date (YYYY-MM-DD) in the business time zone. */
export const todayIn = (tz: string, now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now);
export function range(preset: Preset, today: string): [string, string] {
  const d = new Date(`${today}T00:00:00Z`);
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  if (preset === 'yesterday') { d.setUTCDate(d.getUTCDate() - 1); return [iso(d), iso(d)]; }
  if (preset === 'week') { d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return [iso(d), today]; }
  if (preset === 'month') return [today.slice(0, 8) + '01', today];
  if (preset === 'year') return [today.slice(0, 5) + '01-01', today];
  return [today, today];
}
