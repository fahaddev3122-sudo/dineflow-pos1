'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { friendly, ResourceManager } from '@/components/layout/resource';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/form';
import { Empty, PageHeader, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils/cn';

export default function Tables() {
  const app = useApp();
  const [tab, setTab] = useState<'floor' | 'manage'>('floor');
  const [sel, setSel] = useState<any>(null);
  const tables = useQuery<any[]>(() => supabase().from('tables').select('*, orders(id,receipt_no,total_minor,status)').eq('branch_id', app.branch.id).eq('orders.status', 'open').order('number'), [app.branch.id, app.queue.length, tab]);
  const staff = useQuery<any[]>(() => supabase().from('memberships').select('user_id, profiles(full_name,email)').eq('business_id', app.business.id).eq('active', true) as any, []);
  const floors = [...new Set((tables.data ?? []).map((t) => t.floor))];
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p;
    if (error) toast.error(friendly(error.message)); else { setSel(null); void tables.reload(); }
  };
  const sb = supabase();
  return (
    <>
      <PageHeader title="Tables" description="Green is free, gold is occupied, blue is reserved." />
      {app.can('tables.manage') && <Tabs tabs={[['floor', 'Floor view'], ['manage', 'Manage tables']] as const} value={tab} onChange={setTab} />}
      {tab === 'manage' ? (
        <ResourceManager table="tables" singular="table" writePerm="tables.manage" branchScoped orderBy="number"
          fields={[{ name: 'number', label: 'Table number', required: true }, { name: 'floor', label: 'Floor / area', required: true, default: 'Main' }, { name: 'capacity', label: 'Seats', type: 'number', required: true, default: '4' }]}
          columns={[['Number', (r) => r.number], ['Floor', (r) => r.floor], ['Seats', (r) => r.capacity]]} />
      ) : (
        <>
          {tables.error && <p className="text-sm text-danger">{tables.error}</p>}
          {!tables.loading && !floors.length && <Empty title="No tables yet" hint="Add them under Manage tables." />}
          {floors.map((f) => (
            <section key={f}><h2 className="mb-2 font-bold">{f}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {tables.data!.filter((t) => t.floor === f).map((t) => (
                  <button key={t.id} onClick={() => setSel(t)} className={cn('rounded-2xl border-2 p-4 text-center cursor-pointer', t.status === 'occupied' ? 'border-gold bg-gold/15' : t.status === 'reserved' ? 'border-[#4C7FB8] bg-[#4C7FB8]/10' : 'border-ok/50 bg-ok/10')}>
                    <span className="block font-display text-2xl font-extrabold">{t.number}</span>
                    <span className="text-xs capitalize text-muted">{t.status} · {t.capacity} seats</span>
                    {t.orders.length > 0 && <span className="mt-1 block text-sm font-semibold">{app.money(t.orders.reduce((s: number, o: any) => s + o.total_minor, 0))}</span>}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      <Modal open={!!sel} onClose={() => setSel(null)} title={`Table ${sel?.number ?? ''}`}>
        {sel && <div className="space-y-4">
          {sel.orders.map((o: any) => <p key={o.id} className="flex justify-between rounded-xl bg-soft p-3 text-sm"><span>{o.receipt_no}</span><b>{app.money(o.total_minor)}</b></p>)}
          {sel.orders.length > 0 && <p className="text-sm text-muted">Collect payment from the POS → Unpaid orders.</p>}
          {sel.orders.length > 0 && <Field label="Transfer or merge into table"><Select defaultValue="" onChange={(e) => e.target.value && run(sb.rpc('transfer_table', { p_from: sel.id, p_to: e.target.value }))}><option value="">Choose…</option>{tables.data!.filter((t) => t.id !== sel.id).map((t) => <option key={t.id} value={t.id}>Table {t.number}{t.status === 'occupied' ? ' (merge)' : ''}</option>)}</Select></Field>}
          {app.can('tables.manage') && <>
            <Field label="Assigned waiter"><Select defaultValue={sel.waiter_id ?? ''} onChange={(e) => run(sb.from('tables').update({ waiter_id: e.target.value || null }).eq('id', sel.id))}><option value="">— none —</option>{staff.data?.map((s) => <option key={s.user_id} value={s.user_id}>{s.profiles?.full_name || s.profiles?.email}</option>)}</Select></Field>
            {!sel.orders.length && <Button variant="outline" className="w-full" onClick={() => run(sb.from('tables').update({ status: sel.status === 'reserved' ? 'available' : 'reserved' }).eq('id', sel.id))}>{sel.status === 'reserved' ? 'Cancel reservation' : 'Mark reserved'}</Button>}
          </>}
        </div>}
      </Modal>
    </>
  );
}
