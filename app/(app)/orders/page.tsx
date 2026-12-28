'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Receipt } from '@/components/pos/receipt';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/form';
import { Badge, Card, PageHeader, Skeleton, Table } from '@/components/ui/misc';
import { friendly } from '@/components/layout/resource';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import type { OrderPayload } from '@/types';

export default function Orders() {
  const app = useApp();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<any>(null);
  const list = useQuery<any[]>(() => {
    let query = supabase().from('orders').select('*, order_items(*), payments(*)', { count: 'exact' }).eq('branch_id', app.branch.id);
    if (q) query = query.ilike('receipt_no', `%${q.replace(/[%_\\]/g, '')}%`);
    return query.order('client_created_at', { ascending: false }).range(page * 30, page * 30 + 29);
  }, [app.branch.id, q, page]);

  async function voidOrder(o: any) {
    const reason = prompt('Reason for voiding this order? Any money must be refunded by you.');
    if (!reason) return;
    const { error } = await supabase().rpc('void_order', { p_order: o.id, p_reason: reason });
    if (error) toast.error(friendly(error.message)); else { toast.success('Order voided and stock reversed'); setView(null); void list.reload(); }
  }
  const asPayload = (o: any): OrderPayload => ({
    ...o, created_at: o.client_created_at, service_bp: (o.subtotal_minor - o.discount_minor) ? Math.round((o.service_minor * 10000) / (o.subtotal_minor - o.discount_minor)) : 0,
    items: o.order_items.map((i: any) => ({ ...i, qty_milli: Math.round(Number(i.qty) * 1000) })), payments: o.payments,
  });
  return (
    <>
      <PageHeader title="Order history" description={app.branch.name} />
      <Card className="p-3">
        <Input aria-label="Search receipt" placeholder="Search receipt number" className="mb-3 max-w-xs" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        {list.error && <p className="p-3 text-sm text-danger">{list.error}</p>}
        {list.loading ? <Skeleton className="h-40" /> : <Table head={['#', 'Receipt', 'Time', 'Type', 'Total', 'Status', '']}
          rows={(list.data ?? []).map((o) => [o.order_no, o.receipt_no, new Date(o.client_created_at).toLocaleString(), o.order_type.replace('_', '-'), app.money(o.total_minor),
            <Badge key="s" tone={o.status === 'paid' ? 'ok' : o.status === 'void' ? 'danger' : 'warn'}>{o.status}</Badge>,
            <Button key="v" size="sm" variant="outline" onClick={() => setView(o)}>View</Button>])} />}
        <div className="mt-3 flex justify-end gap-2"><Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={(page + 1) * 30 >= list.count} onClick={() => setPage(page + 1)}>Next</Button></div>
      </Card>
      <Modal open={!!view} onClose={() => setView(null)} title={view?.receipt_no ?? ''}>
        {view && <div className="space-y-3">
          <div className="rounded-xl border bg-white"><Receipt order={asPayload(view)} business={app.business} branch={app.branch} cashier="—" /></div>
          <div className="flex gap-2"><Button className="flex-1" variant="outline" onClick={() => window.print()}>Reprint</Button>
            {app.can('pos.void') && view.status !== 'void' && <Button className="flex-1" variant="danger" onClick={() => voidOrder(view)}>Void order</Button>}</div>
        </div>}
      </Modal>
    </>
  );
}
