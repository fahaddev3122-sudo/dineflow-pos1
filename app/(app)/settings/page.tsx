'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { friendly, ResourceManager } from '@/components/layout/resource';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Badge, Card, Empty, PageHeader, Table, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { fromMinor, toBp, toMinor } from '@/lib/utils/money';

const MODULES = [['tables', 'Table management'], ['kitchen', 'Kitchen display'], ['inventory', 'Inventory'], ['batches', 'Bakery / expiry batches']];
function General() {
  const app = useApp();
  const b = app.business;
  const [f, setF] = useState({ name: b.name, currency: b.currency, timezone: b.timezone, tax: fromMinor(b.tax_bp), service: fromMinor(b.service_bp), footer: b.receipt_footer, paper: String(b.paper_width), loyalty: fromMinor(b.loyalty_per_point_minor), modules: b.modules });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function save() {
    const tax = toBp(f.tax), service = toBp(f.service), loyalty = toMinor(f.loyalty);
    if (f.name.trim().length < 2 || !/^[A-Z]{3}$/.test(f.currency) || tax === null || tax > 10000 || service === null || service > 3000 || loyalty === null) return void toast.error('Check the values (service charge max 30%)');
    try { new Intl.DateTimeFormat('en', { timeZone: f.timezone }); } catch { return void toast.error('Unknown time zone'); }
    const { error, data } = await supabase().from('businesses').update({ name: f.name.trim(), currency: f.currency, timezone: f.timezone, tax_bp: tax, service_bp: service, receipt_footer: f.footer, paper_width: Number(f.paper), loyalty_per_point_minor: loyalty, modules: f.modules }).eq('id', b.id).select();
    if (error || !data?.length) return void toast.error(friendly(error?.message ?? 'permission denied'));
    toast.success('Settings saved'); await app.reload();
  }
  return (
    <Card className="grid max-w-2xl gap-4 sm:grid-cols-2">
      <Field label="Business name"><Input value={f.name} onChange={set('name')} /></Field>
      <Field label="Currency code" help="Two-decimal currencies, e.g. PKR, USD, AED"><Input value={f.currency} maxLength={3} onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })} /></Field>
      <Field label="Time zone"><Input value={f.timezone} onChange={set('timezone')} /></Field>
      <Field label="Default tax %"><Input inputMode="decimal" value={f.tax} onChange={set('tax')} /></Field>
      <Field label="Dine-in service charge %"><Input inputMode="decimal" value={f.service} onChange={set('service')} /></Field>
      <Field label="Receipt paper"><Select value={f.paper} onChange={set('paper')}><option value="80">80 mm</option><option value="58">58 mm</option></Select></Field>
      <Field label="Spend per loyalty point" help="0 turns loyalty off"><Input inputMode="decimal" value={f.loyalty} onChange={set('loyalty')} /></Field>
      <div className="sm:col-span-2"><Field label="Receipt footer"><Textarea value={f.footer} onChange={set('footer')} /></Field></div>
      <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-medium">Modules</legend><div className="flex flex-wrap gap-4">{MODULES.map(([k, l]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#123C32]" checked={f.modules.includes(k)} onChange={(e) => setF({ ...f, modules: e.target.checked ? [...f.modules, k] : f.modules.filter((m) => m !== k) })} />{l}</label>)}</div></fieldset>
      <Button className="sm:col-span-2" onClick={save}>Save settings</Button>
    </Card>
  );
}
function Subscription() {
  const app = useApp();
  const plans = useQuery<any[]>(() => supabase().from('plans').select('*').eq('active', true).order('sort'), []);
  const paid = useQuery<any[]>(() => supabase().from('subscription_payments').select('*').eq('business_id', app.business.id).order('paid_at', { ascending: false }), []);
  const s = app.subscription;
  return (
    <div className="space-y-4">
      <Card><p className="text-sm text-muted">Current plan</p><p className="font-display text-2xl font-bold">{s.plan} <Badge tone={app.subscriptionOk ? 'ok' : 'danger'}>{s.status}</Badge></p><p className="text-sm">Valid until {new Date(s.current_period_end).toLocaleDateString()}</p><p className="mt-2 text-sm text-muted">To renew or change plan, contact DineFlow sales. Online card payment is not enabled.</p></Card>
      <div className="grid gap-4 md:grid-cols-3">{plans.data?.map((p) => <Card key={p.id}><h3 className="font-bold">{p.name}</h3><p className="tabular">{app.money(p.monthly_price_minor)}/month</p><p className="text-sm text-muted">{p.max_branches} branch(es) · {p.max_devices} devices · {p.max_users} users</p></Card>)}</div>
      <Card className="p-3"><h3 className="px-3 py-2 font-bold">Payments received</h3><Table head={['Date', 'Amount', 'Reference']} rows={(paid.data ?? []).map((x) => [new Date(x.paid_at).toLocaleDateString(), app.money(x.amount_minor), x.reference ?? '—'])} /></Card>
    </div>
  );
}
export default function Settings() {
  const app = useApp();
  const [tab, setTab] = useState<'general' | 'branches' | 'devices' | 'plan'>('general');
  if (!app.can('settings.manage')) return <Empty title="Only the owner can change settings" />;
  return (
    <>
      <PageHeader title="Settings" />
      <Tabs tabs={[['general', 'Business'], ['branches', 'Branches'], ['devices', 'Devices'], ['plan', 'Subscription']] as const} value={tab} onChange={setTab} />
      {tab === 'general' && <General />}
      {tab === 'plan' && <Subscription />}
      {tab === 'branches' && <ResourceManager table="branches" singular="branch" writePerm="branches.manage" orderBy="created_at" canDelete={false}
        fields={[{ name: 'name', label: 'Name', required: true }, { name: 'code', label: 'Short code (A-Z, 0-9, max 6)', required: true, help: 'Used in receipt numbers' }, { name: 'address', label: 'Address' }, { name: 'phone', label: 'Phone' }, { name: 'active', label: 'Active', type: 'checkbox', default: true }]}
        columns={[['Name', (r) => r.name], ['Code', (r) => r.code], ['Phone', (r) => r.phone ?? '—'], ['State', (r) => (r.active ? 'Active' : 'Closed')]]} />}
      {tab === 'devices' && <Devices />}
    </>
  );
}
function Devices() {
  const app = useApp();
  const q = useQuery<any[]>(() => supabase().from('devices').select('*, branches(name)').eq('business_id', app.business.id).order('code') as any, []);
  async function toggle(d: any) {
    const { error } = await supabase().from('devices').update({ active: !d.active }).eq('id', d.id);
    if (error) toast.error(friendly(error.message)); else void q.reload();
  }
  return <Card className="p-3"><p className="px-3 py-2 text-sm text-muted">Deactivate lost devices. Sync a device before deactivating it, or its queued sales will be held for review.</p>
    <Table head={['Code', 'Name', 'Branch', 'Last seen', 'State', '']} rows={(q.data ?? []).map((d) => [d.code, d.name, d.branches?.name, new Date(d.last_seen_at).toLocaleString(), d.active ? 'Active' : 'Off', <Button key="t" size="sm" variant="outline" onClick={() => toggle(d)}>{d.active ? 'Deactivate' : 'Activate'}</Button>])} /></Card>;
}
