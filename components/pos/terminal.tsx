'use client';
import { ChefHat, Minus, Pause, Plus, Printer, Search, ShoppingBag, Split, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { Badge, Empty, Skeleton } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { calculate, percentOf } from '@/lib/database/calc';
import { openCashDrawer, serialSupported } from '@/lib/hardware/escpos';
import { ensureDevice, loadCatalog, openOrders, type OpenOrder } from '@/lib/offline/catalog';
import { deviceId, enqueue, kvGet, kvSet, nextReceiptNo } from '@/lib/offline/db';
import { cn } from '@/lib/utils/cn';
import { toBp, toMinor } from '@/lib/utils/money';
import type { CartLine, Catalog, Modifier, OrderPayload, OrderType, PaymentInput, Product, Variant } from '@/types';
import { PaymentForm } from './payment';
import { Receipt } from './receipt';

interface Draft { id: string; at: string; label: string; lines: CartLine[]; type: OrderType; table: string; customer: string; discount: string; discountType: 'amount' | 'percent' }

export function Terminal() {
  const app = useApp();
  const bid = app.business.id, br = app.branch.id;
  const [catalog, setCatalog] = useState<Catalog | null | undefined>(undefined);
  const [device, setDevice] = useState<{ id: string; code: string } | null>(null);
  const [deviceError, setDeviceError] = useState('');
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [lines, setLines] = useState<CartLine[]>([]);
  const [type, setType] = useState<OrderType>('takeaway');
  const [table, setTable] = useState('');
  const [customer, setCustomer] = useState('');
  const [discount, setDiscount] = useState('');
  const [discountType, setDiscountType] = useState<'amount' | 'percent'>('amount');
  const [picking, setPicking] = useState<Product | null>(null);
  const [paying, setPaying] = useState(false);
  const [splitSel, setSplitSel] = useState<Set<string> | null>(null);
  const [done, setDone] = useState<OrderPayload | null>(null);
  const [held, setHeld] = useState<Draft[]>([]);
  const [opens, setOpens] = useState<OpenOrder[]>([]);
  const [panel, setPanel] = useState<'held' | 'open' | null>(null);
  const [settling, setSettling] = useState<OpenOrder | null>(null);
  const [showCart, setShowCart] = useState(false);
  const busy = useRef(false);

  const refreshOpen = useCallback(() => openOrders(bid, br).then(setOpens), [bid, br]);
  useEffect(() => {
    let live = true;
    const load = () => loadCatalog(bid, br).then((r) => { if (live) setCatalog(r.catalog); });
    // saved menu and device code first, network refresh second
    void kvGet<Catalog>(bid, `catalog-${br}`).then((c) => { if (live && c) setCatalog((old) => old ?? c); });
    void kvGet<string>(bid, `device-${br}`).then((code) => { if (live && code) setDevice((old) => old ?? { id: deviceId(), code }); });
    void load();
    ensureDevice(bid, br).then((d) => { if (live) { setDevice(d); setDeviceError(''); } }).catch((e) => { if (live) { setDeviceError(e.message); setDevice(null); } });
    void kvGet<Draft[]>(bid, `held-${br}`).then((h) => setHeld(h ?? []));
    void refreshOpen();
    const t = setInterval(load, 5 * 60_000);
    addEventListener('online', load);
    return () => { live = false; clearInterval(t); removeEventListener('online', load); };
  }, [bid, br, app.online, refreshOpen]);
  useEffect(() => { void refreshOpen(); }, [app.queue, refreshOpen]);
  // restore an unfinished cart after a reload or power cut
  const restored = useRef(false);
  useEffect(() => { void kvGet<CartLine[]>(bid, `cart-${br}`).then((c) => { if (c?.length) setLines(c); restored.current = true; }); }, [bid, br]);
  useEffect(() => { if (restored.current) void kvSet(bid, `cart-${br}`, lines); }, [lines, bid, br]);

  const orderDiscount = useMemo(() => {
    if (splitSel) return 0;
    if (!discount) return 0;
    const sub = calculate(lines).subtotal;
    if (discountType === 'percent') return percentOf(sub, Math.min(toBp(discount) ?? 0, 10000));
    return Math.min(toMinor(discount) ?? 0, sub);
  }, [discount, discountType, lines, splitSel]);
  const serviceBp = type === 'dine_in' ? app.business.service_bp : 0;
  const billLines = splitSel ? lines.filter((l) => splitSel.has(l.key)) : lines;
  const totals = calculate(billLines, orderDiscount, serviceBp);

  const addLine = useCallback((p: Product, v?: Variant, mods: Modifier[] = [], note = '') => {
    const price = (v?.price_minor ?? p.price_minor) + mods.reduce((s, m) => s + m.price_minor, 0);
    const sig = [p.id, v?.id, ...mods.map((m) => m.id).sort(), note].join('|');
    setLines((old) => {
      const found = old.find((l) => l.key.startsWith(sig + '#') && l.unit_price_minor === price && !l.discount_minor);
      if (found) return old.map((l) => (l === found ? { ...l, qty_milli: l.qty_milli + 1000 } : l));
      return [...old, { key: `${sig}#${crypto.randomUUID()}`, product_id: p.id, variant_id: v?.id ?? null, name: p.name, variant_name: v?.name ?? null,
        qty_milli: 1000, unit: p.unit, unit_price_minor: price, discount_minor: 0, tax_bp: p.tax_bp ?? app.business.tax_bp, modifiers: mods, note }];
    });
  }, [app.business.tax_bp]);
  const pick = useCallback((p: Product) => {
    const needs = catalog?.variants.some((v) => v.product_id === p.id) || catalog?.modifiers.some((m) => !m.product_id || m.product_id === p.id);
    if (needs) setPicking(p); else addLine(p);
  }, [catalog, addLine]);

  const scan = useCallback((code: string) => {
    if (!catalog) return false;
    const v = catalog.variants.find((x) => x.barcode === code);
    const p = v ? catalog.products.find((x) => x.id === v.product_id) : catalog.products.find((x) => x.barcode === code || x.sku === code);
    if (!p || !p.available) return false;
    if (v) addLine(p, v); else pick(p);
    return true;
  }, [catalog, addLine, pick]);

  // USB / Bluetooth scanners type the code quickly and press Enter.
  useEffect(() => {
    let buf = '', last = 0;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || e.ctrlKey || e.metaKey) return;
      if (e.timeStamp - last > 80) buf = '';
      last = e.timeStamp;
      if (e.key === 'Enter') { if (buf.length >= 4) { e.preventDefault(); if (!scan(buf)) toast.error(`Unknown barcode ${buf}`); } buf = ''; }
      else if (e.key.length === 1) buf += e.key;
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [scan]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (catalog?.products ?? []).filter((p) => p.available && (!cat || p.category_id === cat) && (!s || p.name.toLowerCase().includes(s) || p.sku?.toLowerCase() === s || p.barcode === s)).slice(0, 200);
  }, [catalog, cat, q]);

  const reset = () => { setLines([]); setDiscount(''); setCustomer(''); setTable(''); setSplitSel(null); };

  async function submit(payments: PaymentInput[]) {
    if (busy.current) return;
    if (!device) throw new Error(deviceError || 'Device is not ready yet');
    if (!app.subscriptionOk) throw new Error('Your subscription is not active');
    if (!billLines.length) return;
    busy.current = true;
    try {
      const now = new Date();
      const payload: OrderPayload = {
        business_id: bid, branch_id: br, device_id: device.id, cashier_id: app.userId, client_uuid: crypto.randomUUID(),
        receipt_no: await nextReceiptNo(bid, app.branch.code, device.code, now), order_type: type,
        table_id: type === 'dine_in' && table ? table : null, customer_id: customer || null, note: '', created_at: now.toISOString(),
        discount_minor: orderDiscount, service_bp: serviceBp, total_minor: totals.total,
        items: billLines.map(({ key: _k, unit: _u, ...l }) => l), payments,
      };
      // Saved locally first: the sale exists even if the network or browser dies right now.
      await enqueue(bid, { id: payload.client_uuid, kind: 'create_order', businessId: bid, payload, label: payload.receipt_no, total: payload.total_minor, createdAt: payload.created_at });
      dispatchEvent(new Event('dineflow:queued'));
      await app.refreshQueue();
      setPaying(false); setShowCart(false);
      if (splitSel && splitSel.size < lines.length) { setLines(lines.filter((l) => !splitSel.has(l.key))); setSplitSel(null); setDiscount(''); } else reset();
      if (payments.length) setDone(payload); else toast.success(`Sent to kitchen · ${payload.receipt_no}`);
    } finally { busy.current = false; }
  }

  async function settle(order: OpenOrder, payments: PaymentInput[]) {
    await enqueue(bid, { id: payments[0].client_uuid, kind: 'settle_order', businessId: bid, label: `Payment ${order.receipt_no}`, total: order.total, createdAt: new Date().toISOString(),
      payload: { business_id: bid, order_client_uuid: order.client_uuid, paid_at: new Date().toISOString(), payments } });
    dispatchEvent(new Event('dineflow:queued'));
    await app.refreshQueue();
    setSettling(null); setPanel(null);
    toast.success(`Payment saved for ${order.receipt_no}`);
  }

  const saveHeld = async (h: Draft[]) => { setHeld(h); await kvSet(bid, `held-${br}`, h); };
  async function hold() {
    const label = table ? `Table ${catalog?.tables.find((t) => t.id === table)?.number}` : `${lines.length} item(s)`;
    await saveHeld([...held, { id: crypto.randomUUID(), at: new Date().toISOString(), label, lines, type, table, customer, discount, discountType }]);
    reset(); toast.success('Order held on this device');
  }
  async function resume(d: Draft) {
    if (lines.length) return void toast.error('Finish or hold the current order first');
    setLines(d.lines); setType(d.type); setTable(d.table); setCustomer(d.customer); setDiscount(d.discount); setDiscountType(d.discountType);
    await saveHeld(held.filter((x) => x.id !== d.id)); setPanel(null);
  }
  const setQty = (key: string, milli: number) => setLines((o) => (milli <= 0 ? o.filter((l) => l.key !== key) : o.map((l) => (l.key === key ? { ...l, qty_milli: milli, discount_minor: Math.min(l.discount_minor, Math.round((l.unit_price_minor * milli) / 1000)) } : l))));
  const patch = (key: string, p: Partial<CartLine>) => setLines((o) => o.map((l) => (l.key === key ? { ...l, ...p } : l)));

  if (catalog === undefined) return <div className="grid gap-3 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-36" />)}</div>;
  if (catalog === null) return <Empty title="No saved menu on this device" hint="Connect to the internet once so products can be downloaded for offline billing." />;

  const tableNo = (id: string | null) => catalog.tables.find((t) => t.id === id)?.number;
  const kitchen = app.business.modules.includes('kitchen');

  const cart = (
    <div className="flex h-full flex-col">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1">
        {(['dine_in', 'takeaway', 'delivery'] as const).map((t) => (
          <button key={t} onClick={() => setType(t)} className={cn('rounded-lg py-2 text-sm font-medium capitalize cursor-pointer', type === t && 'bg-card shadow-sm')}>{t.replace('_', '-')}</button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {type === 'dine_in' && app.business.modules.includes('tables') && (
          <Select aria-label="Table" value={table} onChange={(e) => setTable(e.target.value)}><option value="">No table</option>{catalog.tables.map((t) => <option key={t.id} value={t.id}>Table {t.number}{opens.some((o) => o.table_id === t.id) ? ' (occupied)' : t.status === 'reserved' ? ' (reserved)' : ''}</option>)}</Select>
        )}
        <Select aria-label="Customer" value={customer} onChange={(e) => setCustomer(e.target.value)}><option value="">Walk-in customer</option>{catalog.customers.map((c) => <option key={c.id} value={c.id}>{c.name} {c.phone}</option>)}</Select>
      </div>
      <div className="my-3 min-h-32 flex-1 space-y-2 overflow-y-auto">
        {!lines.length && <Empty title="Cart is empty" hint="Tap a product or scan a barcode." />}
        {lines.map((l) => {
          const weighed = ['kg', 'g', 'l', 'ml'].includes(l.unit);
          return (
            <div key={l.key} className="rounded-xl border p-2.5">
              <div className="flex items-start gap-2">
                {splitSel && <input type="checkbox" aria-label={`Include ${l.name}`} className="mt-1 size-5 accent-[#123C32]" checked={splitSel.has(l.key)} onChange={() => { const s = new Set(splitSel); if (!s.delete(l.key)) s.add(l.key); setSplitSel(s); }} />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{l.name}{l.variant_name && <span className="text-muted"> · {l.variant_name}</span>}</p>
                  {l.modifiers.length > 0 && <p className="text-xs text-muted">+ {l.modifiers.map((m) => m.name).join(', ')}</p>}
                </div>
                <span className="text-sm font-semibold tabular">{app.money(calculate([l]).subtotal)}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Button size="icon" variant="outline" aria-label="Decrease" onClick={() => setQty(l.key, l.qty_milli - 1000)}>{l.qty_milli <= 1000 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}</Button>
                {weighed
                  ? <Input aria-label={`Quantity in ${l.unit}`} className="w-20 text-center" inputMode="decimal" defaultValue={l.qty_milli / 1000} key={l.qty_milli} onBlur={(e) => { const n = Math.round(Number(e.target.value) * 1000); if (n > 0) setQty(l.key, n); }} />
                  : <span className="w-8 text-center font-semibold tabular">{l.qty_milli / 1000}</span>}
                <Button size="icon" variant="outline" aria-label="Increase" onClick={() => setQty(l.key, l.qty_milli + 1000)}><Plus className="size-4" /></Button>
                <Input aria-label="Item note" placeholder="Note" className="min-w-0 flex-1" value={l.note} onChange={(e) => patch(l.key, { note: e.target.value })} />
                {app.can('pos.discount') && <Input aria-label="Item discount" placeholder="Disc." inputMode="decimal" className="w-16" defaultValue={l.discount_minor ? l.discount_minor / 100 : ''} onBlur={(e) => patch(l.key, { discount_minor: Math.min(toMinor(e.target.value) ?? 0, calculate([{ ...l, discount_minor: 0 }]).subtotal) })} />}
              </div>
            </div>
          );
        })}
      </div>
      {app.can('pos.discount') && !splitSel && (
        <div className="flex gap-2">
          <Input aria-label="Order discount" placeholder="Order discount" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          <Select aria-label="Discount type" className="w-32" value={discountType} onChange={(e) => setDiscountType(e.target.value as 'amount' | 'percent')}><option value="amount">{app.business.currency}</option><option value="percent">%</option></Select>
        </div>
      )}
      <dl className="my-3 space-y-1 text-sm tabular">
        <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{app.money(totals.subtotal)}</dd></div>
        {totals.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd>-{app.money(totals.discount)}</dd></div>}
        {totals.tax > 0 && <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd>{app.money(totals.tax)}</dd></div>}
        {totals.service > 0 && <div className="flex justify-between"><dt className="text-muted">Service</dt><dd>{app.money(totals.service)}</dd></div>}
        <div className="flex justify-between border-t pt-2 font-display text-xl font-extrabold"><dt>Total</dt><dd>{app.money(totals.total)}</dd></div>
      </dl>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" disabled={!lines.length} onClick={hold}><Pause className="size-4" />Hold</Button>
        <Button variant="outline" disabled={lines.length < 2} onClick={() => setSplitSel(splitSel ? null : new Set())}><Split className="size-4" />{splitSel ? 'Cancel' : 'Split bill'}</Button>
        <Button variant="outline" disabled={!billLines.length || !kitchen} onClick={() => submit([]).catch((e) => toast.error(e.message))}><ChefHat className="size-4" />Kitchen</Button>
      </div>
      <Button size="lg" variant="gold" className="mt-2 h-14 w-full text-lg" disabled={!billLines.length || !device} onClick={() => setPaying(true)}>Charge {app.money(totals.total)}</Button>
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_390px]">
      <section className="min-w-0 space-y-3">
        {deviceError && <p role="alert" className="rounded-xl bg-danger/15 p-3 text-sm text-danger">{deviceError}</p>}
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-3.5 size-4 text-muted" />
            <Input aria-label="Search or scan" className="h-11 pl-9" placeholder="Search products or scan barcode" value={q} onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && scan(q.trim())) setQ(''); }} />
          </div>
          <Button variant="outline" className="h-11" onClick={() => setPanel('held')}>Held <Badge>{held.length}</Badge></Button>
          <Button variant="outline" className="h-11" onClick={() => { void refreshOpen(); setPanel('open'); }}>Unpaid <Badge>{opens.length}</Badge></Button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[{ id: '', name: 'All' }, ...catalog.categories].map((c) => (
            <button key={c.id} onClick={() => setCat(c.id)} className={cn('whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium cursor-pointer', cat === c.id ? 'border-brand bg-brand text-brand-fg' : 'bg-card')}>{c.name}</button>
          ))}
        </div>
        {!shown.length ? <Empty title="No products found" hint={catalog.products.length ? 'Try another search or category.' : 'Add products under Menu.'} /> : (
          <div className="grid grid-cols-2 gap-3 pb-24 sm:grid-cols-3 xl:grid-cols-4">
            {shown.map((p) => (
              <button key={p.id} onClick={() => pick(p)} className="overflow-hidden rounded-2xl border bg-card text-left transition hover:border-gold active:scale-[.97] cursor-pointer">
                <div className="grid h-24 place-items-center bg-soft font-display text-3xl font-extrabold text-accent/40">
                  {/* eslint-disable-next-line @next/next/no-img-element -- must load from the service worker cache offline */}
                  {p.image_url ? <img src={p.image_url} alt="" loading="lazy" className="h-24 w-full object-cover" /> : p.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="p-3"><p className="line-clamp-2 min-h-10 text-sm font-semibold">{p.name}</p><p className="mt-1 text-sm font-bold text-accent tabular">{app.money(p.price_minor)}</p></div>
              </button>
            ))}
          </div>
        )}
      </section>
      <aside className="sticky top-20 hidden h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border bg-card p-4 lg:block">{cart}</aside>
      <Button size="lg" variant="gold" className="fixed inset-x-4 bottom-4 z-20 lg:hidden" onClick={() => setShowCart(true)}><ShoppingBag className="size-5" />{lines.length} item(s) · {app.money(totals.total)}</Button>
      <Modal open={showCart && !paying} onClose={() => setShowCart(false)} title="Current order"><div className="h-[75vh]">{cart}</div></Modal>

      <Modal open={!!picking} onClose={() => setPicking(null)} title={picking?.name ?? ''}>
        {picking && <Options product={picking} catalog={catalog} onAdd={(v, m, n) => { addLine(picking, v, m, n); setPicking(null); }} />}
      </Modal>
      <Modal open={paying} onClose={() => setPaying(false)} title="Payment">{paying && <PaymentForm total={totals.total} onPay={submit} />}</Modal>
      <Modal open={!!done} onClose={() => setDone(null)} title="Sale complete">
        {done && (
          <div className="space-y-3">
            {!app.online && <p className="rounded-xl bg-warn/15 p-2 text-center text-sm text-warn">Saved on this device. It will sync when internet returns.</p>}
            <div className="max-h-[50vh] overflow-y-auto rounded-xl border bg-white"><Receipt order={done} business={app.business} branch={app.branch} cashier={app.name || app.email} /></div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => window.print()}><Printer className="size-4" />Print</Button>
              <Button onClick={() => setDone(null)}>New sale</Button>
            </div>
            {serialSupported() && <Button variant="ghost" className="w-full" onClick={() => openCashDrawer().catch((e) => toast.error(e.message))}>Open cash drawer (USB serial)</Button>}
          </div>
        )}
      </Modal>
      <Modal open={panel === 'held'} onClose={() => setPanel(null)} title="Held orders">
        {!held.length ? <Empty title="No held orders" /> : held.map((d) => (
          <div key={d.id} className="mb-2 flex items-center gap-3 rounded-xl border p-3">
            <div className="flex-1"><p className="font-semibold">{d.label}</p><p className="text-xs text-muted">{new Date(d.at).toLocaleTimeString()} · {app.money(calculate(d.lines).total)}</p></div>
            <Button size="sm" onClick={() => resume(d)}>Resume</Button>
            <Button size="icon" variant="ghost" aria-label="Discard" onClick={() => confirm('Discard this held order?') && saveHeld(held.filter((x) => x.id !== d.id))}><Trash2 className="size-4" /></Button>
          </div>
        ))}
      </Modal>
      <Modal open={panel === 'open'} onClose={() => { setPanel(null); setSettling(null); }} title={settling ? `Pay ${settling.receipt_no}` : 'Unpaid orders'}>
        {settling ? <PaymentForm total={settling.total} onPay={(p) => settle(settling, p)} />
          : !opens.length ? <Empty title="No unpaid orders" /> : opens.map((o) => (
            <div key={o.client_uuid} className="mb-2 flex items-center gap-3 rounded-xl border p-3">
              <div className="flex-1"><p className="font-semibold">{tableNo(o.table_id) ? `Table ${tableNo(o.table_id)} · ` : ''}{o.receipt_no}</p><p className="text-xs text-muted">{new Date(o.created_at).toLocaleTimeString()} {o.local && '· not synced yet'}</p></div>
              <span className="font-semibold tabular">{app.money(o.total)}</span>
              <Button size="sm" onClick={() => setSettling(o)}>Pay</Button>
            </div>
          ))}
      </Modal>
    </div>
  );
}

function Options({ product, catalog, onAdd }: { product: Product; catalog: Catalog; onAdd: (v: Variant | undefined, m: Modifier[], note: string) => void }) {
  const app = useApp();
  const variants = catalog.variants.filter((v) => v.product_id === product.id);
  const mods = catalog.modifiers.filter((m) => !m.product_id || m.product_id === product.id);
  const [variant, setVariant] = useState(variants[0]?.id ?? '');
  const [sel, setSel] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const chip = (on: boolean) => cn('rounded-xl border px-3 py-3 text-left text-sm font-medium cursor-pointer', on && 'border-brand bg-brand text-brand-fg');
  return (
    <div className="space-y-4">
      {variants.length > 0 && <div><p className="mb-2 text-sm font-medium">Size / variant</p><div className="grid grid-cols-2 gap-2">{variants.map((v) => <button key={v.id} className={chip(variant === v.id)} onClick={() => setVariant(v.id)}>{v.name}<br /><span className="tabular">{app.money(v.price_minor)}</span></button>)}</div></div>}
      {mods.length > 0 && <div><p className="mb-2 text-sm font-medium">Add-ons & modifiers</p><div className="grid grid-cols-2 gap-2">{mods.map((m) => <button key={m.id} className={chip(sel.includes(m.id))} onClick={() => setSel(sel.includes(m.id) ? sel.filter((x) => x !== m.id) : [...sel, m.id])}>{m.name}{m.price_minor > 0 && <span className="tabular"> +{app.money(m.price_minor)}</span>}</button>)}</div></div>}
      <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. less spicy" /></Field>
      <Button size="lg" className="w-full" onClick={() => onAdd(variants.find((v) => v.id === variant), mods.filter((m) => sel.includes(m.id)).map(({ id, name, price_minor }) => ({ id, name, price_minor })), note.trim())}>Add to order</Button>
    </div>
  );
}
