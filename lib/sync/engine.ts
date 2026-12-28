// Offline transaction queue. Pure logic with injected storage and transport so it can be tested.
export type OpStatus = 'pending' | 'syncing' | 'failed' | 'rejected' | 'synced';
export interface QueueOp {
  id: string; seq: number; kind: 'create_order' | 'settle_order'; businessId: string;
  payload: unknown; label: string; total: number; createdAt: string;
  status: OpStatus; attempts: number; nextAttemptAt: number; error?: string; syncedAt?: string; serverOrderNo?: number;
}
export interface QueueStore { all(): Promise<QueueOp[]>; put(op: QueueOp): Promise<void> }
export interface SendError { message: string; code?: string; status?: number }
export type Send = (op: QueueOp) => Promise<{ data?: { order_no?: number; mismatch?: boolean } | null; error?: SendError | null }>;

/** Permanent errors are kept for a human to review; everything else is retried. Nothing is ever dropped. */
export function classify(e: SendError): 'retry' | 'reject' {
  const msg = e.message ?? '';
  if (/ORDER_NOT_SYNCED|JWT|fetch|network|timeout/i.test(msg) || e.status === 401 || e.code?.startsWith('PGRST3')) return 'retry';
  if (/^INVALID|Subscription is not active|Not allowed|not allowed/i.test(msg)) return 'reject';
  if (e.code && /^(22|23|42501)/.test(e.code)) return 'reject';
  return 'retry';
}
export const backoffMs = (attempts: number) => Math.min(2000 * 2 ** Math.max(attempts - 1, 0), 5 * 60_000);

export async function processQueue(store: QueueStore, send: Send, opts: { force?: boolean; now?: () => number } = {}) {
  const now = opts.now ?? Date.now;
  const ops = (await store.all()).filter((o) => o.status !== 'synced').sort((a, b) => a.seq - b.seq);
  let synced = 0;
  for (const op of ops) {
    if (op.status === 'rejected') continue;
    // "syncing" here means the app closed mid-request: safe to resend because the server is idempotent.
    if (!opts.force && op.status === 'failed' && op.nextAttemptAt > now()) break; // preserve order
    await store.put({ ...op, status: 'syncing' });
    let res: Awaited<ReturnType<Send>>;
    try { res = await send(op); }
    catch (e) { res = { error: { message: `network: ${(e as Error).message}` } }; }
    const attempts = op.attempts + 1;
    if (!res.error && res.data?.mismatch) {
      await store.put({ ...op, attempts, status: 'rejected', error: 'Server already holds a different sale with this ID. Logged for review.' });
    } else if (!res.error) {
      await store.put({ ...op, attempts, status: 'synced', error: undefined, syncedAt: new Date(now()).toISOString(), serverOrderNo: res.data?.order_no });
      synced++;
    } else if (classify(res.error) === 'reject') {
      await store.put({ ...op, attempts, status: 'rejected', error: res.error.message });
    } else {
      await store.put({ ...op, attempts, status: 'failed', error: res.error.message, nextAttemptAt: now() + backoffMs(attempts) });
      break;
    }
  }
  return { synced };
}
/** Manual retry after the cause (permission, subscription) has been fixed. */
export const requeue = (op: QueueOp): QueueOp => ({ ...op, status: 'pending', attempts: 0, nextAttemptAt: 0, error: undefined });
