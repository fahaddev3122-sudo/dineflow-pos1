'use client';
import { useState } from 'react';
import { Input, Select } from '@/components/ui/form';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { range, todayIn, type Preset } from '@/lib/utils/dates';

export interface Report {
  sales: number; net_sales: number; tax: number; service: number; discounts: number; cost: number; orders: number; pending: number; voided: number;
  expenses: number; supplier_payments: number;
  by_day: { day: string; sales: number; orders: number }[]; by_payment: { method: string; amount: number; count: number }[];
  by_product: { name: string; qty: number; sales: number; profit: number }[]; by_category: { category: string; qty: number; sales: number }[];
  by_employee: { employee: string; orders: number; sales: number }[]; by_branch: { branch: string; orders: number; sales: number }[];
  by_expense: { category: string; amount: number }[];
}
export function useReport(initial: Preset = 'today') {
  const app = useApp();
  const today = todayIn(app.business.timezone);
  const [preset, setPreset] = useState<Preset>(initial);
  const [custom, setCustom] = useState<[string, string]>([today, today]);
  const [scope, setScope] = useState<'branch' | 'all'>('branch');
  const [from, to] = preset === 'custom' ? custom : range(preset, today);
  const q = useQuery<Report>(() => supabase().rpc('report', { p_business: app.business.id, p_branch: scope === 'all' ? null : app.branch.id, p_from: from, p_to: to }) as any,
    [from, to, scope, app.branch.id, app.queue.filter((o) => o.status === 'synced').length]);
  const filters = (
    <div className="no-print flex flex-wrap items-center gap-2">
      <Select aria-label="Period" className="w-36" value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
        <option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">This week</option>
        <option value="month">This month</option><option value="year">This year</option><option value="custom">Custom range</option>
      </Select>
      {preset === 'custom' && <><Input aria-label="From" type="date" className="w-40" value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} /><Input aria-label="To" type="date" className="w-40" value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} /></>}
      {app.branches.length > 1 && <Select aria-label="Scope" className="w-40" value={scope} onChange={(e) => setScope(e.target.value as 'all')}><option value="branch">{app.branch.name}</option><option value="all">All branches</option></Select>}
    </div>
  );
  return { ...q, filters, from, to };
}
