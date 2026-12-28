'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { useApp } from '@/hooks/use-app';
import { splitEvenly } from '@/lib/database/calc';
import { fromMinor, toMinor } from '@/lib/utils/money';
import type { Method, PaymentInput } from '@/types';

export const METHODS: [Method, string][] = [['cash', 'Cash'], ['card', 'Card'], ['bank', 'Bank transfer'], ['digital', 'Digital']];
interface Part { id: string; method: Method; amount: string; tendered: string; reference: string }

export function PaymentForm({ total, onPay }: { total: number; onPay: (p: PaymentInput[]) => Promise<void> }) {
  const app = useApp();
  // IDs are fixed when the form opens, so a double tap cannot create a second payment.
  const part = (amount: number, method: Method = 'cash'): Part => ({ id: crypto.randomUUID(), method, amount: fromMinor(amount), tendered: '', reference: '' });
  const [parts, setParts] = useState<Part[]>(() => [part(total)]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const set = (i: number, patch: Partial<Part>) => setParts(parts.map((p, n) => (n === i ? { ...p, ...patch } : p)));
  const paid = parts.reduce((s, p) => s + (toMinor(p.amount) ?? 0), 0);
  const single = parts.length === 1;

  const split = (n: number) => setParts(splitEvenly(total, n).map((a) => part(a)));

  async function submit() {
    if (lock.current) return;
    const out: PaymentInput[] = [];
    for (const p of parts) {
      const amount = single ? total : toMinor(p.amount);
      if (amount === null) return void toast.error('Check the payment amounts');
      const tendered = p.method === 'cash' && p.tendered ? toMinor(p.tendered) : null;
      if (tendered !== null && tendered < amount) return void toast.error('Cash received is less than the amount due');
      out.push({ client_uuid: p.id, method: p.method, amount_minor: amount, ...(tendered !== null && { tendered_minor: tendered }), ...(p.reference && { reference: p.reference }) });
    }
    if (out.reduce((s, p) => s + p.amount_minor, 0) !== total) return void toast.error('Payments must add up to the total');
    lock.current = true; setBusy(true);
    try { await onPay(out); } catch (e) { toast.error((e as Error).message); lock.current = false; setBusy(false); }
  }
  const tendered = toMinor(parts[0].tendered);
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-soft p-4 text-center"><p className="text-sm text-muted">Amount due</p><p className="font-display text-3xl font-extrabold tabular">{app.money(total)}</p></div>
      {parts.map((p, i) => (
        <div key={p.id} className="space-y-2 rounded-2xl border p-3">
          <div className="flex gap-2">
            <Select aria-label="Payment method" value={p.method} onChange={(e) => set(i, { method: e.target.value as Method })}>{METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            {!single && <Input aria-label="Amount" inputMode="decimal" value={p.amount} onChange={(e) => set(i, { amount: e.target.value })} />}
            {!single && <Button size="icon" variant="ghost" aria-label="Remove payment" onClick={() => setParts(parts.filter((_, n) => n !== i))}><Trash2 className="size-4" /></Button>}
          </div>
          {p.method === 'cash'
            ? <Input aria-label="Cash received" inputMode="decimal" placeholder="Cash received (optional)" value={p.tendered} onChange={(e) => set(i, { tendered: e.target.value })} />
            : <Input aria-label="Reference" placeholder="Reference / approval code (optional)" value={p.reference} onChange={(e) => set(i, { reference: e.target.value })} />}
          {p.method !== 'cash' && <p className="text-xs text-muted">Confirm on your card machine or banking app. DineFlow only records it.</p>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Button size="sm" variant="outline" onClick={() => setParts([...(single ? [{ ...parts[0], amount: fromMinor(total) }] : parts), part(Math.max(total - (single ? total : paid), 0), 'card')])}><Plus className="size-4" />Split payment</Button>
        {[2, 3, 4].map((n) => <Button key={n} size="sm" variant="ghost" onClick={() => split(n)}>÷{n}</Button>)}
        {!single && <span className={paid === total ? 'text-ok' : 'text-danger'}>Remaining {app.money(total - paid)}</span>}
      </div>
      {single && parts[0].method === 'cash' && tendered !== null && tendered >= total && <p className="text-center text-lg font-semibold">Change: {app.money(tendered - total)}</p>}
      <Button size="lg" className="w-full" disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Complete payment'}</Button>
    </div>
  );
}
