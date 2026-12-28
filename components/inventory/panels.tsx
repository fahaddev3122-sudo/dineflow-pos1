'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { friendly } from '@/components/layout/resource';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { Badge, Card, Skeleton, Table } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { toMinor } from '@/lib/utils/money';

const useIngredients = () => {
  const app = useApp();
  return useQuery<any[]>(() => supabase().from('ingredients').select('*, ingredient_stock(branch_id,qty)').eq('business_id', app.business.id).order('name').limit(1000), [app.branch.id]);
};

export function StockPanel() {
  const app = useApp();
  const ing = useIngredients();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ ingredient: '', kind: 'adjustment', qty: '', note: '', batch: '', production: '', expiry: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const qtyOf = (i: any) => Number(i.ingredient_stock.find((s: any) => s.branch_id === app.branch.id)?.qty ?? 0);

  async function save() {
    const qty = Number(f.qty);
    if (!f.ingredient || !Number.isFinite(qty) || qty === 0) return void toast.error('Choose an item and enter a quantity');
    setBusy(true);
    const { error } = await supabase().rpc('adjust_stock', { p_branch: app.branch.id, p_ingredient: f.ingredient, p_kind: f.kind, p_qty: qty, p_note: f.note,
      p_batch_no: f.batch || null, p_production: f.production || null, p_expiry: f.expiry || null });
    setBusy(false);
    if (error) return void toast.error(friendly(error.message));
    toast.success('Stock updated'); setOpen(false); setF({ ...f, qty: '', note: '', batch: '' }); void ing.reload();
  }
  return (
    <Card className="p-3">
      <div className="mb-2 flex justify-between gap-2 px-2"><p className="text-sm text-muted">Stock at {app.branch.name}</p>{app.can('inventory.manage') && <Button onClick={() => setOpen(true)}>Adjust / waste / produce</Button>}</div>
      {ing.loading ? <Skeleton className="h-40" /> : <Table empty="Add ingredients or tracked products first" head={['Item', 'Quantity', 'Low-stock alert', 'Value', 'State']}
        rows={(ing.data ?? []).map((i) => [i.name, `${qtyOf(i)} ${i.unit}`, Number(i.low_stock), app.money(Math.round(Math.max(qtyOf(i), 0) * i.cost_minor)),
          <Badge key="s" tone={qtyOf(i) <= 0 ? 'danger' : qtyOf(i) <= Number(i.low_stock) ? 'warn' : 'ok'}>{qtyOf(i) <= 0 ? 'out' : qtyOf(i) <= Number(i.low_stock) ? 'low' : 'ok'}</Badge>])} />}
      <Modal open={open} onClose={() => setOpen(false)} title="Stock entry">
        <div className="space-y-3">
          <Field label="Item"><Select value={f.ingredient} onChange={set('ingredient')}><option value="">Choose…</option>{ing.data?.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</Select></Field>
          <Field label="Type"><Select value={f.kind} onChange={set('kind')}><option value="adjustment">Adjustment (+ or -)</option><option value="wastage">Wastage</option><option value="production">Production batch</option><option value="purchase">Stock in (without purchase order)</option></Select></Field>
          <Field label="Quantity"><Input inputMode="decimal" value={f.qty} onChange={set('qty')} /></Field>
          <Field label="Note"><Input value={f.note} onChange={set('note')} /></Field>
          {(f.kind === 'production' || f.kind === 'purchase') && <div className="grid grid-cols-3 gap-2"><Field label="Batch no."><Input value={f.batch} onChange={set('batch')} /></Field><Field label="Made on"><Input type="date" value={f.production} onChange={set('production')} /></Field><Field label="Expires"><Input type="date" value={f.expiry} onChange={set('expiry')} /></Field></div>}
          <Button className="w-full" disabled={busy} onClick={save}>Save entry</Button>
        </div>
      </Modal>
    </Card>
  );
}

export function PurchasePanel() {
  const app = useApp();
  const ing = useIngredients();
  const suppliers = useQuery<any[]>(() => supabase().from('suppliers').select('id,name').eq('business_id', app.business.id).order('name'), []);
  const list = useQuery<any[]>(() => supabase().from('purchases').select('*, suppliers(name), purchase_items(qty, ingredients(name,unit))').eq('branch_id', app.branch.id).order('created_at', { ascending: false }).limit(100), [app.branch.id]);
  const blank = { ingredient_id: '', qty: '', cost: '' };
  const [open, setOpen] = useState(false);
  const [supplier, setSupplier] = useState('');
  const [items, setItems] = useState([blank]);
  async function create() {
    const rows = items.map((i) => ({ ingredient_id: i.ingredient_id, qty: Number(i.qty), unit_cost_minor: toMinor(i.cost) }));
    if (rows.some((r) => !r.ingredient_id || !(r.qty > 0) || r.unit_cost_minor === null)) return void toast.error('Complete every line');
    const { error } = await supabase().rpc('create_purchase', { p_branch: app.branch.id, p_supplier: supplier || null, p_items: rows, p_note: null });
    if (error) return void toast.error(friendly(error.message));
    setOpen(false); setItems([blank]); void list.reload();
  }
  async function receive(id: string) {
    const { error } = await supabase().rpc('receive_purchase', { p_id: id });
    if (error) toast.error(friendly(error.message)); else { toast.success('Stock received'); void list.reload(); }
  }
  return (
    <Card className="p-3">
      <div className="mb-2 flex justify-end">{app.can('inventory.manage') && <Button onClick={() => setOpen(true)}>New purchase order</Button>}</div>
      <Table empty="No purchase orders" head={['Date', 'Supplier', 'Items', 'Total', 'Status', '']}
        rows={(list.data ?? []).map((p) => [new Date(p.created_at).toLocaleDateString(), p.suppliers?.name ?? '—', p.purchase_items.map((i: any) => `${Number(i.qty)} ${i.ingredients.unit} ${i.ingredients.name}`).join(', '), app.money(p.total_minor),
          <Badge key="s" tone={p.status === 'received' ? 'ok' : 'warn'}>{p.status}</Badge>, p.status === 'ordered' && app.can('inventory.manage') ? <Button key="r" size="sm" onClick={() => receive(p.id)}>Receive</Button> : null])} />
      <Modal wide open={open} onClose={() => setOpen(false)} title="New purchase order">
        <div className="space-y-3">
          <Field label="Supplier"><Select value={supplier} onChange={(e) => setSupplier(e.target.value)}><option value="">— none —</option>{suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          {items.map((it, n) => {
            const set = (p: Partial<typeof blank>) => setItems(items.map((x, i) => (i === n ? { ...x, ...p } : x)));
            return <div key={n} className="grid grid-cols-[2fr_1fr_1fr] gap-2"><Select aria-label="Item" value={it.ingredient_id} onChange={(e) => set({ ingredient_id: e.target.value })}><option value="">Item…</option>{ing.data?.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</Select><Input aria-label="Quantity" placeholder="Qty" inputMode="decimal" value={it.qty} onChange={(e) => set({ qty: e.target.value })} /><Input aria-label="Unit cost" placeholder="Unit cost" inputMode="decimal" value={it.cost} onChange={(e) => set({ cost: e.target.value })} /></div>;
          })}
          <div className="flex justify-between"><Button variant="outline" onClick={() => setItems([...items, blank])}>Add line</Button><Button onClick={create}>Create order</Button></div>
        </div>
      </Modal>
    </Card>
  );
}

export function HistoryPanel({ batches }: { batches?: boolean }) {
  const app = useApp();
  const q = useQuery<any[]>(() => (batches
    ? supabase().from('stock_batches').select('*, ingredients(name,unit)').eq('branch_id', app.branch.id).gt('remaining_qty', 0).order('expiry_date').limit(200)
    : supabase().from('inventory_movements').select('*, ingredients(name,unit)').eq('branch_id', app.branch.id).order('created_at', { ascending: false }).limit(200)), [app.branch.id, batches]);
  const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), today = new Date().toISOString().slice(0, 10);
  return (
    <Card className="p-3">
      {batches
        ? <Table empty="No batches in stock. Record one as a production batch or stock-in." head={['Batch', 'Item', 'Made', 'Expires', 'Remaining']}
          rows={(q.data ?? []).map((b) => [b.batch_no, b.ingredients.name, b.production_date ?? '—', b.expiry_date ? <Badge key="e" tone={b.expiry_date < today ? 'danger' : b.expiry_date <= soon ? 'warn' : 'ok'}>{b.expiry_date}</Badge> : '—', `${Number(b.remaining_qty)} ${b.ingredients.unit}`])} />
        : <Table empty="No stock movements yet" head={['Time', 'Item', 'Type', 'Quantity', 'Note']}
          rows={(q.data ?? []).map((m) => [new Date(m.created_at).toLocaleString(), m.ingredients.name, m.kind, `${Number(m.qty) > 0 ? '+' : ''}${Number(m.qty)} ${m.ingredients.unit}`, m.note ?? '—'])} />}
    </Card>
  );
}
