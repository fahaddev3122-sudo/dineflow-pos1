'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cachedContext, loadContext } from '@/lib/auth/context';
import { queueStore } from '@/lib/offline/db';
import { supabase } from '@/lib/supabase/client';
import { processQueue, requeue, type QueueOp } from '@/lib/sync/engine';
import { formatMoney } from '@/lib/utils/money';
import type { AppContext, Branch } from '@/types';

interface App extends AppContext {
  branch: Branch; setBranch: (id: string) => void; can: (p: string) => boolean; money: (v: number) => string; reload: () => Promise<void>;
  online: boolean; queue: QueueOp[]; syncNow: (force?: boolean) => Promise<void>; refreshQueue: () => Promise<void>; retry: (op: QueueOp) => Promise<void>;
  subscriptionOk: boolean;
}
const Ctx = createContext<App | null>(null);
export const useApp = () => { const v = useContext(Ctx); if (!v) throw new Error('useApp outside provider'); return v; };

export function AppProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [ctx, setCtx] = useState<AppContext | null>(null);
  const [branchId, setBranchId] = useState('');
  const [online, setOnline] = useState(true);
  const [queue, setQueue] = useState<QueueOp[]>([]);
  const bid = ctx?.business.id;

  const reload = useCallback(async () => {
    // show the saved session at once so a slow or dead connection never blocks billing
    const saved = cachedContext();
    if (saved) { setCtx((c) => c ?? saved); setBranchId(localStorage.getItem('dineflow.branch') ?? ''); }
    const r = await loadContext().catch(() => null);
    if (!r) return;
    if ('redirect' in r) { window.location.assign(r.redirect); return; }
    setCtx(r.ctx);
    setBranchId(localStorage.getItem('dineflow.branch') ?? '');
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const refreshQueue = useCallback(async () => {
    if (bid) setQueue((await queueStore(bid).all()).sort((a, b) => b.seq - a.seq));
  }, [bid]);

  const syncNow = useCallback(async (force = false) => {
    if (!bid || !navigator.onLine) return refreshQueue();
    const run = async () => {
      const sb = supabase();
      // Without a session every request would be refused, so wait for sign-in instead.
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;
      await processQueue(queueStore(bid), async (op) => {
        const res = await sb.rpc(op.kind, { p: op.payload });
        return { data: res.data, error: res.error ? { message: res.error.message, code: res.error.code, status: res.status } : null };
      }, { force });
    };
    // only one tab syncs at a time
    if (navigator.locks) await navigator.locks.request(`dineflow-sync-${bid}`, run); else await run();
    await refreshQueue();
  }, [bid, refreshQueue]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const up = () => { setOnline(true); void syncNow(true); void reload(); };
    const down = () => setOnline(false);
    const queued = () => void syncNow();
    addEventListener('online', up); addEventListener('offline', down); addEventListener('dineflow:queued', queued);
    void navigator.storage?.persist?.();
    void syncNow(true);
    const t = setInterval(() => void syncNow(), 10_000);
    return () => { removeEventListener('online', up); removeEventListener('offline', down); removeEventListener('dineflow:queued', queued); clearInterval(t); };
  }, [syncNow, reload]);

  const value = useMemo<App | null>(() => {
    if (!ctx) return null;
    const branch = ctx.branches.find((b) => b.id === branchId) ?? ctx.branches[0];
    return {
      ...ctx, branch, online, queue, syncNow, refreshQueue, reload,
      setBranch: (id) => { localStorage.setItem('dineflow.branch', id); setBranchId(id); },
      can: (p) => ctx.role === 'owner' || ctx.permissions.includes(p),
      money: (v) => formatMoney(v, ctx.business.currency),
      retry: async (op) => { await queueStore(ctx.business.id).put(requeue(op)); await syncNow(true); },
      subscriptionOk: ctx.business.status === 'active' && ['trialing', 'active'].includes(ctx.subscription.status) && new Date(ctx.subscription.current_period_end) > new Date(),
    };
  }, [ctx, branchId, online, queue, syncNow, refreshQueue, reload]);

  if (!value) return <>{fallback}</>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
