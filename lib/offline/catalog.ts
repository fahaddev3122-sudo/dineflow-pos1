'use client';
import { supabase } from '@/lib/supabase/client';
import { deviceId, kvGet, kvSet, queueStore } from './db';
import type { Catalog, OrderPayload, SettlePayload } from '@/types';

/** Fetch every row (PostgREST returns at most 1000 per request). */
async function all<T>(table: string, cols: string, bid: string, order: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase().from(table).select(cols).eq('business_id', bid).order(order).order('id').range(from, from + 999);
    if (error) throw error;
    out.push(...(data as unknown as T[]));
    if (data.length < 1000) return out;
  }
}
export async function loadCatalog(bid: string, branchId: string): Promise<{ catalog: Catalog | null; fresh: boolean }> {
  const key = `catalog-${branchId}`;
  if (navigator.onLine) {
    try {
      const [categories, products, variants, modifiers, tables, customers] = await Promise.all([
        all<Catalog['categories'][number]>('categories', 'id,name', bid, 'sort'),
        all<Catalog['products'][number]>('products', 'id,category_id,name,description,sku,barcode,image_url,unit,price_minor,tax_bp,available', bid, 'name'),
        all<Catalog['variants'][number]>('product_variants', 'id,product_id,name,price_minor,barcode', bid, 'price_minor'),
        all<Catalog['modifiers'][number]>('modifiers', 'id,product_id,name,price_minor,kind', bid, 'name'),
        supabase().from('tables').select('id,number,floor,status').eq('branch_id', branchId).order('number').then((r) => r.data ?? []),
        supabase().from('customers').select('id,name,phone').eq('business_id', bid).order('name').limit(1000).then((r) => r.data ?? []),
      ]);
      const catalog: Catalog = { categories, products, variants, modifiers, tables, customers, cachedAt: new Date().toISOString() };
      await kvSet(bid, key, catalog);
      // warm the image cache so pictures show offline
      products.forEach((p) => { if (p.image_url) void fetch(p.image_url, { mode: 'no-cors' }).catch(() => {}); });
      return { catalog, fresh: true };
    } catch { /* fall back to the saved copy */ }
  }
  return { catalog: (await kvGet<Catalog>(bid, key)) ?? null, fresh: false };
}

/** Returns the short device code used in receipt numbers. Needs internet the first time only. */
export async function ensureDevice(bid: string, branchId: string): Promise<{ id: string; code: string }> {
  const id = deviceId(), key = `device-${branchId}`;
  if (navigator.onLine) {
    const { data, error } = await supabase().rpc('register_device', { p_business: bid, p_branch: branchId, p_device: id, p_name: navigator.platform || 'Terminal' });
    if (data) { await kvSet(bid, key, data); return { id, code: data as string }; }
    if (error && !/fetch/i.test(error.message)) {
      if (/limit|deactivated/i.test(error.message)) await kvSet(bid, key, null);
      throw new Error(error.message);
    }
  }
  const code = await kvGet<string>(bid, key);
  if (!code) throw new Error('Connect to the internet once to set up this device.');
  return { id, code };
}

export interface OpenOrder { client_uuid: string; receipt_no: string; table_id: string | null; total: number; created_at: string; local: boolean; id?: string }
/** Unpaid orders: last server copy, adjusted by whatever is still queued on this device. */
export async function openOrders(bid: string, branchId: string): Promise<OpenOrder[]> {
  const key = `open-${branchId}`;
  if (navigator.onLine) {
    const { data } = await supabase().from('orders').select('id,client_uuid,receipt_no,table_id,total_minor,client_created_at')
      .eq('branch_id', branchId).eq('status', 'open').order('client_created_at');
    if (data) await kvSet(bid, key, data.map((o) => ({ id: o.id, client_uuid: o.client_uuid, receipt_no: o.receipt_no, table_id: o.table_id, total: o.total_minor, created_at: o.client_created_at, local: false })));
  }
  const map = new Map(((await kvGet<OpenOrder[]>(bid, key)) ?? []).map((o) => [o.client_uuid, o]));
  for (const op of (await queueStore(bid).all()).sort((a, b) => a.seq - b.seq)) {
    if (op.kind === 'create_order') {
      const p = op.payload as OrderPayload;
      if (p.branch_id === branchId && !p.payments.length && op.status !== 'synced') map.set(p.client_uuid, { client_uuid: p.client_uuid, receipt_no: p.receipt_no, table_id: p.table_id, total: p.total_minor, created_at: p.created_at, local: true });
    } else if (op.status !== 'rejected') map.delete((op.payload as SettlePayload).order_client_uuid);
  }
  return [...map.values()];
}
