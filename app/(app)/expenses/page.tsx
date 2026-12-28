'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { friendly, ResourceManager } from '@/components/layout/resource';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { Card, Empty, PageHeader, Stat, Table, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { todayIn } from '@/lib/utils/dates';
import { toMinor } from '@/lib/utils/money';

function CashRegister() {
  const app = useApp();
  const [amount, setAmount] = useState('');
  const [move, setMove] = useState({ direction: 'out', amount: '', reason: '' });
  const q = useQuery<any[]>(() => supabase().from('cash_registers').select('*, cash_movements(*)').eq('branch_id', app.branch.id).order('opened_at', { ascending: false }).limit(20), [app.branch.id]);
  const open = q.data?.find((r) => !r.closed_at);
  const expected = useQuery<number>(async () => (open ? supabase().rpc('register_expected', { p_register: open.id }) : { data: 0, error: null }) as any, [open?.id, open?.cash_movements.length, app.queue.length]);
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p;
    if (error) toast.error(friendly(error.message)); else { setAmount(''); setMove({ ...move, amount: '', reason: '' }); void q.reload(); void expected.reload(); }
  };
  const sb = supabase();
  const openIt = () => { const v = toMinor(amount); if (v === null) return void toast.error('Enter the opening cash'); void run(sb.rpc('open_register', { p_branch: app.branch.id, p_opening: v })); };
  const close = () => { const v = toMinor(amount); if (v === null) return void toast.error('Count the drawer and enter the amount'); if (app.queue.some((o) => o.status !== 'synced') && !confirm('Some sales are not synced yet, so expected cash may be too low. Close anyway?')) return; void run(sb.rpc('close_register', { p_register: open.id, p_counted: v })); };
  const addMove = () => { const v = toMinor(move.amount); if (!v || !move.reason.trim()) return void toast.error('Enter amount and reason'); void run(sb.from('cash_movements').insert({ business_id: app.business.id, register_id: open.id, direction: move.direction, amount_minor: v, reason: move.reason.trim() })); };
  return (
    <div className="space-y-4">
      {q.error && <p className="text-sm text-danger">{q.error}</p>}
      {!open ? (
        <Card className="max-w-md space-y-3"><h2 className="font-bold">Open the register</h2><Field label="Opening cash"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field><Button onClick={openIt}>Open register</Button></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Stat label="Expected cash in drawer" value={app.money(expected.data ?? 0)} hint={`Opened ${new Date(open.opened_at).toLocaleString()} with ${app.money(open.opening_minor)}`} />
          <Card className="space-y-2"><h2 className="font-bold">Cash in / out</h2><Select aria-label="Direction" value={move.direction} onChange={(e) => setMove({ ...move, direction: e.target.value })}><option value="in">Cash in</option><option value="out">Cash out</option></Select><Input aria-label="Amount" placeholder="Amount" value={move.amount} onChange={(e) => setMove({ ...move, amount: e.target.value })} /><Input aria-label="Reason" placeholder="Reason" value={move.reason} onChange={(e) => setMove({ ...move, reason: e.target.value })} /><Button variant="outline" onClick={addMove}>Record</Button></Card>
          <Card className="space-y-2"><h2 className="font-bold">Close and reconcile</h2><Input aria-label="Counted cash" placeholder="Counted cash" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /><Button onClick={close}>Close register</Button></Card>
        </div>
      )}
      <Card className="p-3"><h2 className="px-3 py-2 font-bold">Previous sessions</h2><Table head={['Opened', 'Closed', 'Expected', 'Counted', 'Difference']}
        rows={(q.data ?? []).filter((r) => r.closed_at).map((r) => [new Date(r.opened_at).toLocaleString(), new Date(r.closed_at).toLocaleString(), app.money(r.expected_minor), app.money(r.counted_minor), <b key="d" className={r.counted_minor - r.expected_minor < 0 ? 'text-danger' : 'text-ok'}>{app.money(r.counted_minor - r.expected_minor)}</b>])} /></Card>
    </div>
  );
}
export default function Expenses() {
  const app = useApp();
  const [tab, setTab] = useState<'cash' | 'expense' | 'supplier_payment'>('cash');
  if (!app.can('cash.manage') && !app.can('expenses.manage')) return <Empty title="You do not have access" />;
  const supplier = tab === 'supplier_payment';
  return (
    <>
      <PageHeader title="Cash & expenses" description="The daily financial summary and profit & loss are under Reports." />
      <Tabs tabs={[['cash', 'Cash register'], ['expense', 'Expenses'], ['supplier_payment', 'Supplier payments']] as const} value={tab} onChange={setTab} />
      {tab === 'cash' ? <CashRegister /> : !app.can('expenses.manage') ? <Empty title="You do not have access to expenses" /> : (
        <ResourceManager key={tab} table="expenses" singular={supplier ? 'payment' : 'expense'} writePerm="expenses.manage" branchScoped orderBy="spent_on" ascending={false} filter={{ kind: tab }} select="*, suppliers(name)"
          fields={[{ name: 'amount_minor', label: 'Amount', type: 'money', required: true },
            supplier ? { name: 'supplier_id', label: 'Supplier', required: true, options: { table: 'suppliers', label: 'name' } }
              : { name: 'category', label: 'Category', required: true, default: 'General', options: ['General', 'Rent', 'Utilities', 'Salaries', 'Supplies', 'Maintenance', 'Marketing', 'Transport'].map((c) => [c, c]) },
            { name: 'method', label: 'Paid by', required: true, default: 'cash', options: [['cash', 'Cash'], ['card', 'Card'], ['bank', 'Bank'], ['digital', 'Digital']] },
            { name: 'spent_on', label: 'Date', type: 'date', required: true, default: todayIn(app.business.timezone) }, { name: 'note', label: 'Note', type: 'textarea' }]}
          columns={[['Date', (r) => r.spent_on], [supplier ? 'Supplier' : 'Category', (r) => (supplier ? r.suppliers?.name : r.category)], ['Amount', (r) => app.money(r.amount_minor)], ['Paid by', (r) => r.method], ['Note', (r) => r.note ?? '—']]} />
      )}
    </>
  );
}
