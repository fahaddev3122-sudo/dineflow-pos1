'use client';
import Link from 'next/link';
import { PaymentChart, SalesChart } from '@/components/dashboard/charts';
import { useReport } from '@/components/dashboard/report-data';
import { Button } from '@/components/ui/button';
import { Badge, Card, Empty, PageHeader, Skeleton, Stat, Table } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';

export default function Page() {
  const app = useApp();
  if (!app.can('reports.view')) return <Empty title={`Welcome, ${app.name || app.email}`} hint="Your role does not include the dashboard." action={<Button asChild><Link href={app.can('pos.sell') ? '/pos' : app.can('kitchen.view') ? '/kitchen' : '/inventory'}>Start working</Link></Button>} />;
  return <Dashboard />;
}
function Dashboard() {
  const app = useApp();
  const r = useReport('today');
  const recent = useQuery<any[]>(() => supabase().from('orders').select('id,receipt_no,total_minor,status,client_created_at').eq('branch_id', app.branch.id).order('client_created_at', { ascending: false }).limit(8), [app.branch.id, app.queue.length]);
  const stock = useQuery<any[]>(() => supabase().from('ingredients').select('id,name,unit,low_stock,ingredient_stock(branch_id,qty)').eq('business_id', app.business.id).limit(1000), []);
  const low = (stock.data ?? []).map((i) => ({ ...i, qty: Number(i.ingredient_stock.find((s: any) => s.branch_id === app.branch.id)?.qty ?? 0) })).filter((i) => i.qty <= Number(i.low_stock) && (Number(i.low_stock) > 0 || i.qty < 0));
  const d = r.data;
  return (
    <>
      <PageHeader title="Dashboard" description={`${app.business.name} · ${r.from === r.to ? r.from : `${r.from} to ${r.to}`}`}>{r.filters}</PageHeader>
      {r.error && <p role="alert" className="rounded-xl bg-warn/15 p-3 text-sm text-warn">{r.error}</p>}
      {!d ? (r.loading && <div className="grid gap-4 sm:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-28" />)}</div>) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Stat label="Sales" value={app.money(d.sales)} hint={`Includes ${app.money(d.tax)} tax and ${app.money(d.service)} service`} />
            <Stat label="Paid orders" value={d.orders} hint={`${d.voided} voided`} />
            <Stat label="Average order value" value={app.money(d.orders ? Math.round(d.sales / d.orders) : 0)} />
            <Stat label="Estimated gross profit" value={app.money(d.net_sales - d.cost)} hint="Sales before tax and service, minus item cost. Expenses not deducted." />
            <Stat label="Expenses" value={app.money(d.expenses)} />
            <Stat label="Pending (unpaid) orders" value={d.pending} />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2"><h2 className="mb-3 font-bold">Sales</h2><SalesChart data={d.by_day} money={app.money} /></Card>
            <Card><h2 className="mb-3 font-bold">Payment methods</h2><PaymentChart data={d.by_payment} money={app.money} /></Card>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card className="p-3"><h2 className="px-3 py-2 font-bold">Best sellers</h2><Table head={['Product', 'Qty', 'Sales']} rows={d.by_product.slice(0, 6).map((p) => [p.name, Number(p.qty), app.money(p.sales)])} /></Card>
            <Card className="p-3"><h2 className="px-3 py-2 font-bold">Branch performance</h2><Table head={['Branch', 'Orders', 'Sales']} rows={d.by_branch.map((b) => [b.branch, b.orders, app.money(b.sales)])} /></Card>
          </div>
        </>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-3"><h2 className="px-3 py-2 font-bold">Recent transactions</h2><Table head={['Receipt', 'Time', 'Total', 'Status']} rows={(recent.data ?? []).map((o) => [o.receipt_no, new Date(o.client_created_at).toLocaleString(), app.money(o.total_minor), <Badge key="s" tone={o.status === 'paid' ? 'ok' : o.status === 'void' ? 'danger' : 'warn'}>{o.status}</Badge>])} /></Card>
        <Card className="p-3"><h2 className="px-3 py-2 font-bold">Low stock alerts</h2><Table empty="Stock levels look fine" head={['Item', 'In stock', 'Alert at']} rows={low.slice(0, 8).map((i) => [i.name, <Badge key="q" tone="danger">{i.qty} {i.unit}</Badge>, Number(i.low_stock)])} /></Card>
      </div>
    </>
  );
}
