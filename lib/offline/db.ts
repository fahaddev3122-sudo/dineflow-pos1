// One IndexedDB database per business, so tenants sharing a device never mix data.
import { openDB, type IDBPDatabase } from 'idb';
import type { QueueOp, QueueStore } from '@/lib/sync/engine';

const cache = new Map<string, Promise<IDBPDatabase>>();
export function localDb(businessId: string) {
  let p = cache.get(businessId);
  if (!p) {
    p = openDB(`dineflow-${businessId}`, 1, {
      upgrade(db) {
        db.createObjectStore('kv');
        db.createObjectStore('queue', { keyPath: 'id' });
      },
    });
    cache.set(businessId, p);
  }
  return p;
}
export async function kvGet<T>(bid: string, key: string): Promise<T | undefined> { return (await localDb(bid)).get('kv', key); }
export async function kvSet(bid: string, key: string, value: unknown) { await (await localDb(bid)).put('kv', value, key); }

export function queueStore(bid: string): QueueStore {
  return {
    async all() { return (await localDb(bid)).getAll('queue'); },
    async put(op) { await (await localDb(bid)).put('queue', op); },
  };
}
/** Atomically allocate the next local sequence number and store the sale. */
export async function enqueue(bid: string, op: Omit<QueueOp, 'seq' | 'status' | 'attempts' | 'nextAttemptAt'>) {
  const db = await localDb(bid);
  const tx = db.transaction(['kv', 'queue'], 'readwrite');
  const seq = ((await tx.objectStore('kv').get('seq')) ?? 0) + 1;
  await tx.objectStore('kv').put(seq, 'seq');
  const full: QueueOp = { ...op, seq, status: 'pending', attempts: 0, nextAttemptAt: 0 };
  await tx.objectStore('queue').add(full);
  await tx.done;
  return full;
}
export async function nextReceiptNo(bid: string, branchCode: string, deviceCode: string, at = new Date()) {
  const db = await localDb(bid);
  const day = `${String(at.getFullYear()).slice(2)}${String(at.getMonth() + 1).padStart(2, '0')}${String(at.getDate()).padStart(2, '0')}`;
  const tx = db.transaction('kv', 'readwrite');
  const key = `rcpt-${branchCode}-${day}`;
  const n = ((await tx.store.get(key)) ?? 0) + 1;
  await tx.store.put(n, key);
  await tx.done;
  return `${branchCode}-${deviceCode}-${day}-${String(n).padStart(4, '0')}`;
}
export function deviceId(): string {
  let id = localStorage.getItem('dineflow.device');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('dineflow.device', id); }
  return id;
}
