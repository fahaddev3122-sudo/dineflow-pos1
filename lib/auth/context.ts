'use client';
import { supabase } from '@/lib/supabase/client';
import type { AppContext, Branch, Business } from '@/types';

const KEY = 'dineflow.ctx';
export const cachedContext = (): AppContext | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
export const clearContext = () => { try { localStorage.removeItem(KEY); } catch {} };
export type ContextResult = { ctx: AppContext; offline: boolean } | { redirect: string };

export async function loadContext(): Promise<ContextResult> {
  const sb = supabase();
  const cached = cachedContext();
  const fallback = (): ContextResult => (cached ? { ctx: cached, offline: true } : { redirect: '/offline' });
  if (!navigator.onLine) return fallback();
  const { data: { session }, error: authError } = await sb.auth.getSession();
  // an unreachable auth server is not a sign-out
  if (!session) return authError && cached ? fallback() : { redirect: '/login' };
  const user = session.user;
  const fetchMembership = () => sb.from('memberships').select('business_id,role_key,permission_overrides,branch_ids,businesses(*)')
    .eq('user_id', user.id).eq('active', true).order('created_at').limit(1);
  let m = await fetchMembership();
  if (m.error) return fallback();
  const admin = await sb.rpc('is_super_admin');
  if (!m.data.length) {
    await sb.rpc('accept_invitations');
    m = await fetchMembership();
    if (!m.data?.length) return { redirect: admin.data ? '/super-admin' : '/onboarding' };
  }
  const row = m.data[0] as unknown as { business_id: string; role_key: string; permission_overrides: Record<string, boolean>; branch_ids: string[] | null; businesses: Business };
  const [branches, sub, perms, profile] = await Promise.all([
    sb.from('branches').select('*').eq('business_id', row.business_id).eq('active', true).order('created_at'),
    sb.from('subscriptions').select('status,current_period_end,plans(name,features)').eq('business_id', row.business_id).single(),
    sb.from('role_permissions').select('permission_key').eq('role_key', row.role_key),
    sb.from('profiles').select('full_name').eq('id', user.id).single(),
  ]);
  if (branches.error || sub.error || perms.error) return fallback();
  const set = new Set(perms.data.map((p) => p.permission_key as string));
  Object.entries(row.permission_overrides ?? {}).forEach(([k, v]) => (v ? set.add(k) : set.delete(k)));
  const plan = sub.data.plans as unknown as { name: string; features: string[] };
  const ctx: AppContext = {
    userId: user.id, email: user.email ?? '', name: profile.data?.full_name ?? '', isSuperAdmin: Boolean(admin.data), role: row.role_key,
    permissions: [...set], business: row.businesses, branches: (branches.data as Branch[]).filter((b) => !row.branch_ids || row.branch_ids.includes(b.id)),
    subscription: { status: sub.data.status, current_period_end: sub.data.current_period_end, plan: plan.name, features: plan.features },
  };
  localStorage.setItem(KEY, JSON.stringify(ctx));
  return { ctx, offline: false };
}
