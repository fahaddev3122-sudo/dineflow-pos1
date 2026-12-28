import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { enqueue, nextReceiptNo, queueStore } from '@/lib/offline/db';
import { classify, processQueue, requeue, type QueueOp, type Send } from '@/lib/sync/engine';

const sale = (id: string, bid: string) => ({ id, kind: 'create_order' as const, businessId: bid, payload: { id }, label: id, total: 100, createdAt: new Date().toISOString() });
/** fake server with the same idempotency rule as create_order */
function server() {
  const orders = new Map<string, number>();
  let online = false, dropReply = false;
  const send: Send = async (op) => {
    if (!online) throw new Error('offline');
    if (!orders.has(op.id)) orders.set(op.id, orders.size + 1);
    if (dropReply) { dropReply = false; throw new Error('connection lost after commit'); }
    return { data: { order_no: orders.get(op.id) } };
  };
  return { orders, send, set online(v: boolean) { online = v; }, loseNextReply() { dropReply = true; } };
}

describe('offline sync', () => {
  it('keeps sales while offline, then syncs each exactly once', async () => {
    const s = server(), store = queueStore('a');
    await enqueue('a', sale('1', 'a')); await enqueue('a', sale('2', 'a'));
    await processQueue(store, s.send, { force: true });
    expect((await store.all()).map((o) => o.status).sort()).toEqual(['failed', 'pending']);
    s.online = true; s.loseNextReply();
    await processQueue(store, s.send, { force: true });
    await processQueue(store, s.send, { force: true });
    await processQueue(store, s.send, { force: true });
    expect(s.orders.size).toBe(2);
    expect((await store.all()).every((o) => o.status === 'synced')).toBe(true);
  });
  it('recovers an operation left in "syncing" by a crash', async () => {
    const s = server(), store = queueStore('crash'); s.online = true;
    const op = await enqueue('crash', sale('c', 'crash'));
    await store.put({ ...op, status: 'syncing' });
    await processQueue(store, s.send);
    expect((await store.all())[0].status).toBe('synced');
  });
  it('respects back-off', async () => {
    const s = server(), store = queueStore('b'); await enqueue('b', sale('x', 'b'));
    await processQueue(store, s.send, { now: () => 1000 });
    s.online = true;
    expect((await processQueue(store, s.send, { now: () => 1500 })).synced).toBe(0);
    expect((await processQueue(store, s.send, { now: () => 10_000 })).synced).toBe(1);
  });
  it('keeps rejected sales, continues with the rest, and allows manual retry', async () => {
    const store = queueStore('r');
    await enqueue('r', sale('bad', 'r')); await enqueue('r', sale('good', 'r'));
    await processQueue(store, async (op: QueueOp) => (op.id === 'bad' ? { error: { message: 'INVALID: total mismatch', code: 'P0001' } } : { data: {} }));
    const all = await store.all();
    expect(all).toHaveLength(2);
    const bad = all.find((o) => o.id === 'bad')!;
    expect(bad.status).toBe('rejected');
    expect(requeue(bad).status).toBe('pending');
  });
  it('classifies errors', () => {
    expect(classify({ message: 'TypeError: Failed to fetch' })).toBe('retry');
    expect(classify({ message: 'JWT expired', code: 'PGRST301' })).toBe('retry');
    expect(classify({ message: 'ORDER_NOT_SYNCED', code: 'P0001' })).toBe('retry');
    expect(classify({ message: 'duplicate key', code: '23505' })).toBe('reject');
  });
  it('isolates businesses and numbers receipts per device', async () => {
    await enqueue('t1', sale('only-t1', 't1'));
    expect(await queueStore('t2').all()).toEqual([]);
    const at = new Date(2026, 0, 5);
    expect(await nextReceiptNo('t1', 'MAIN', 'D01', at)).toBe('MAIN-D01-260105-0001');
    expect(await nextReceiptNo('t1', 'MAIN', 'D01', at)).toBe('MAIN-D01-260105-0002');
  });
});
