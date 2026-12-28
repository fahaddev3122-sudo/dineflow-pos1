// Best-effort per-instance limiter. Supabase Auth applies its own limits as the authoritative backstop.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number, now = Date.now()) {
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) { hits.set(key, list); return false; }
  list.push(now); hits.set(key, list);
  return true;
}
