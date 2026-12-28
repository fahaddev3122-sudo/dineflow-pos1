'use client';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Logo } from '@/components/layout/brand';
import { ThemeToggle } from '@/components/layout/theme';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Badge, Card, PageHeader, Skeleton, Stat, Table, Tabs } from '@/components/ui/misc';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { formatMoney, fromMinor, toMinor } from '@/lib/utils/money';

const money = (v: number) => formatMoney(v, 'PKR');
const FEATURES = ['pos', 'reports', 'inventory', 'employees', 'advanced_pos', 'multi_branch', 'advanced_analytics', 'advanced_permissions', 'priority_support'];

function Plans() {
  const q = useQuery<any[]>(() => supabase().from('plans').select('*').order('sort'), []);
  return <div className="grid gap-4 lg:grid-cols-3">{q.data?.map((p) => <PlanCard key={p.id} plan={p} onSaved={q.reload} />)}</div>;
}
function PlanCard({ plan, onSaved }: { plan: any; onSaved: () => void }) {
  const [f, setF] = useState({ monthly: fromMinor(plan.monthly_price_minor), yearly: fromMinor(plan.yearly_price_minor), trial_days: plan.trial_days, max_branches: plan.max_branches, max_devices: plan.max_devices, max_users: plan.max_users, features: plan.features as string[] });
  async function save() {
    const m = toMinor(f.monthly), y = toMinor(f.yearly);
    if (m === null || y === null) return void toast.error('Invalid price');
    const { error } = await supabase().from('plans').update({ monthly_price_minor: m, yearly_price_minor: y, trial_days: Number(f.trial_days), max_branches: Number(f.max_branches), max_devices: Number(f.max_devices), max_users: Number(f.max_users), features: f.features }).eq('id', plan.id);
    if (error) toast.error(error.message); else { toast.success(`${plan.name} saved`); onSaved(); }
  }
  const num = (k: 'monthly' | 'yearly' | 'trial_days' | 'max_branches' | 'max_devices' | 'max_users', label: string) => <Field label={label}><Input inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>;
  return (
    <Card className="space-y-3"><h3 className="text-lg font-bold">{plan.name}</h3>
      <div className="grid grid-cols-2 gap-2">{num('monthly', 'Monthly (PKR)')}{num('yearly', 'Yearly (PKR)')}{num('trial_days', 'Trial days')}{num('max_branches', 'Branches')}{num('max_devices', 'Devices')}{num('max_users', 'Users')}</div>
      <fieldset className="grid grid-cols-2 gap-1 text-sm">{FEATURES.map((x) => <label key={x} className="flex gap-2"><input type="checkbox" checked={f.features.includes(x)} onChange={(e) => setF({ ...f, features: e.target.checked ? [...f.features, x] : f.features.filter((y) => y !== x) })} />{x.replace(/_/g, ' ')}</label>)}</fieldset>
      <Button className="w-full" onClick={save}>Save plan</Button></Card>
  );
}
function Business({ b, plans, onDone }: { b: any; plans: any[]; onDone: () => void }) {
  const [f, setF] = useState({ status: b.status, plan: b.plan_id, sub: b.sub_status, cycle: b.billing_cycle, until: b.current_period_end.slice(0, 10), amount: '', reference: '' });
  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => { const { error } = await p; if (error) toast.error(error.message); else { toast.success(ok); onDone(); } };
  const save = () => run(supabase().rpc('admin_set_business', { p_business: b.id, p_status: f.status, p_plan: f.plan, p_sub_status: f.sub, p_cycle: f.cycle, p_period_end: `${f.until}T23:59:59Z` }), 'Updated');
  const pay = () => { const v = toMinor(f.amount); if (!v) return void toast.error('Enter an amount'); void run(supabase().rpc('admin_record_payment', { p_business: b.id, p_amount: v, p_reference: f.reference }), 'Payment recorded'); };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{b.owner_email}</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Account"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="active">Active</option><option value="suspended">Suspended</option></Select></Field>
        <Field label="Plan"><Select value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Subscription"><Select value={f.sub} onChange={(e) => setF({ ...f, sub: e.target.value })}>{['trialing', 'active', 'past_due', 'expired', 'canceled'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Billing"><Select value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value })}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></Select></Field>
      </div>
      <Field label="Valid until"><Input type="date" value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} /></Field>
      <Button className="w-full" onClick={save}>Save / renew</Button>
      <div className="space-y-2 border-t pt-3"><p className="text-sm font-medium">Record a payment you received</p><div className="flex gap-2"><Input aria-label="Amount" placeholder="Amount (PKR)" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /><Input aria-label="Reference" placeholder="Reference" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></div><Button variant="outline" className="w-full" onClick={pay}>Record payment</Button></div>
    </div>
  );
}
function SystemSettings() {
  const q = useQuery<any[]>(() => supabase().from('platform_settings').select('*'), []);
  const [v, setV] = useState<string | null>(null);
  const current = v ?? q.data?.find((s) => s.key === 'contact')?.value?.text ?? '';
  async function save() {
    const { error } = await supabase().from('platform_settings').upsert({ key: 'contact', value: { text: current }, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else toast.success('Saved');
  }
  return <Card className="max-w-xl space-y-3"><Field label="Sales contact details" help="Shown on the public Contact page"><Textarea value={current} onChange={(e) => setV(e.target.value)} /></Field><Button onClick={save}>Save</Button></Card>;
}

export default function SuperAdmin() {
  const [tab, setTab] = useState<'overview' | 'businesses' | 'plans' | 'logs' | 'messages' | 'system'>('overview');
  const [sel, setSel] = useState<any>(null);
  const [q, setQ] = useState('');
  const o = useQuery<any>(() => supabase().rpc('admin_overview') as any, []);
  const plans = useQuery<any[]>(() => supabase().from('plans').select('id,name').order('sort'), []);
  const logs = useQuery<any[]>(() => supabase().from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200), [tab]);
  const msgs = useQuery<any[]>(() => supabase().from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100), [tab]);
  const d = o.data;
  const names = new Map((d?.businesses ?? []).map((b: any) => [b.id, b.name]));
  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-8">
      <div className="flex items-center justify-between"><Logo /><div className="flex items-center gap-2"><ThemeToggle /><Button asChild variant="outline"><Link href="/dashboard">Business app</Link></Button></div></div>
      <PageHeader title="Super Admin" description="Platform management. Tenant sales and customer data are not visible here." />
      <Tabs tabs={[['overview', 'Overview'], ['businesses', 'Businesses'], ['plans', 'Plans & pricing'], ['logs', 'Audit logs'], ['messages', 'Enquiries'], ['system', 'System']] as const} value={tab} onChange={setTab} />
      {o.error && <p role="alert" className="text-danger">{o.error}</p>}
      {!d && o.loading && <Skeleton className="h-60" />}
      {tab === 'overview' && d && <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total businesses" value={d.total} /><Stat label="Active businesses" value={d.active} /><Stat label="Trial accounts" value={d.trial} /><Stat label="Expired subscriptions" value={d.expired} />
          <Stat label="Total revenue" value={money(d.revenue)} hint="Payments you have recorded" /><Stat label="Monthly recurring revenue" value={money(d.mrr)} /><Stat label="New registrations (30 days)" value={d.new_30d} />
        </div>
        <Card><h2 className="mb-3 font-bold">Registrations by month</h2><ResponsiveContainer width="100%" height={240}><BarChart data={d.signups}><XAxis dataKey="month" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} /><Tooltip /><Bar dataKey="count" fill="#1F7A55" radius={6} maxBarSize={60} /></BarChart></ResponsiveContainer></Card>
      </>}
      {tab === 'businesses' && d && <Card className="p-3"><Input aria-label="Search" placeholder="Search name or email" className="mb-3 max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <Table head={['Business', 'Owner', 'Plan', 'Subscription', 'Until', 'Account', '']} rows={d.businesses.filter((b: any) => `${b.name} ${b.owner_email}`.toLowerCase().includes(q.toLowerCase())).map((b: any) => [b.name, b.owner_email, b.plan, <Badge key="s">{b.sub_status}</Badge>, new Date(b.current_period_end).toLocaleDateString(), <Badge key="a" tone={b.status === 'active' ? 'ok' : 'danger'}>{b.status}</Badge>, <Button key="m" size="sm" variant="outline" onClick={() => setSel(b)}>Manage</Button>])} /></Card>}
      {tab === 'plans' && <Plans />}
      {tab === 'logs' && <Card className="p-3"><Table head={['Time', 'Business', 'Action', 'Record', 'Detail']} rows={(logs.data ?? []).map((a) => [new Date(a.created_at).toLocaleString(), String(names.get(a.business_id) ?? '—'), a.action, a.entity, <code key="d" className="text-xs">{JSON.stringify(a.detail).slice(0, 100)}</code>])} /></Card>}
      {tab === 'messages' && <Card className="p-3"><Table empty="No enquiries" head={['Time', 'Name', 'Email', 'Message']} rows={(msgs.data ?? []).map((m) => [new Date(m.created_at).toLocaleString(), m.name, m.email, m.message])} /></Card>}
      {tab === 'system' && <SystemSettings />}
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.name ?? ''}>{sel && plans.data && <Business key={sel.id} b={sel} plans={plans.data} onDone={() => { setSel(null); void o.reload(); }} />}</Modal>
    </div>
  );
}
