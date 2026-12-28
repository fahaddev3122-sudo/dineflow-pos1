'use client';
import { useState } from 'react';
import { useReport, type Report } from '@/components/dashboard/report-data';
import { Button } from '@/components/ui/button';
import { Card, Empty, PageHeader, Skeleton, Table, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { csvText, download, pdf } from '@/lib/utils/export';
import { fromMinor } from '@/lib/utils/money';

const TABS = [['sales', 'Sales'], ['products', 'Products'], ['categories', 'Categories'], ['staff', 'Employees'], ['branches', 'Branches'],
  ['payments', 'Payments'], ['expenses', 'Expenses'], ['profit', 'Profit & loss'], ['inventory', 'Inventory valuation']] as const;
type Tab = (typeof TABS)[number][0];

type Sheet = { head: string[]; rows: (string | number)[][] };
function sheet(tab: Tab, d: Report): Sheet {
  const m = fromMinor;
  switch (tab) {
    case 'sales': return { head: ['Date', 'Orders', 'Sales'], rows: d.by_day.map((x) => [x.day, x.orders, m(x.sales)]) };
    case 'products': return { head: ['Product', 'Quantity', 'Net sales', 'Est. gross profit'], rows: d.by_product.map((x) => [x.name, Number(x.qty), m(x.sales), m(x.profit)]) };
    case 'categories': return { head: ['Category', 'Quantity', 'Net sales'], rows: d.by_category.map((x) => [x.category, Number(x.qty), m(x.sales)]) };
    case 'staff': return { head: ['Employee', 'Orders', 'Sales'], rows: d.by_employee.map((x) => [x.employee, x.orders, m(x.sales)]) };
    case 'branches': return { head: ['Branch', 'Orders', 'Sales'], rows: d.by_branch.map((x) => [x.branch, x.orders, m(x.sales)]) };
    case 'payments': return { head: ['Method', 'Count', 'Amount'], rows: d.by_payment.map((x) => [x.method, x.count, m(x.amount)]) };
    case 'expenses': return { head: ['Category', 'Amount'], rows: d.by_expense.map((x) => [x.category, m(x.amount)]) };
    default: return { head: ['Line', 'Amount'], rows: [
      ['Total collected (sales)', m(d.sales)], ['Less: tax collected', m(-d.tax)], ['Less: service charges', m(-d.service)],
      ['Net product revenue', m(d.net_sales)], ['Less: estimated cost of goods', m(-d.cost)], ['Estimated gross profit', m(d.net_sales - d.cost)],
      ['Less: expenses', m(-d.expenses)], ['Estimated operating result (excl. service charges)', m(d.net_sales - d.cost - d.expenses)],
      ['Memo: supplier payments (cash flow, not deducted again)', m(d.supplier_payments)], ['Memo: discounts given', m(d.discounts)]] };
  }
}

export default function Reports() {
  const app = useApp();
  const r = useReport('month');
  const [tab, setTab] = useState<Tab>('sales');
  const inv = useQuery<any[]>(() => supabase().from('ingredient_stock').select('qty,ingredients(name,unit,cost_minor)').eq('branch_id', app.branch.id).limit(1000), [app.branch.id]);
  if (!app.can('reports.view')) return <Empty title="You do not have access to reports" />;
  const rows = (inv.data ?? []).map((x) => [x.ingredients.name, `${Number(x.qty)} ${x.ingredients.unit}`, fromMinor(x.ingredients.cost_minor), fromMinor(Math.round(Math.max(Number(x.qty), 0) * x.ingredients.cost_minor))] as (string | number)[]);
  const total = (inv.data ?? []).reduce((s, x) => s + Math.round(Math.max(Number(x.qty), 0) * x.ingredients.cost_minor), 0);
  const s: Sheet | null = tab === 'inventory' ? { head: ['Item', 'Quantity', 'Unit cost', 'Value'], rows: [...rows, ['TOTAL', '', '', fromMinor(total)]] } : r.data ? sheet(tab, r.data) : null;
  const title = `${TABS.find((t) => t[0] === tab)![1]} report ${tab === 'inventory' ? app.branch.name : `${r.from} to ${r.to}`}`;
  return (
    <>
      <PageHeader title="Reports" description="Daily, weekly, monthly, yearly or any custom range.">
        {r.filters}
        <Button variant="outline" disabled={!s} onClick={() => s && download(`${title}.csv`, csvText(s.head, s.rows))}>CSV</Button>
        <Button variant="outline" disabled={!s} onClick={() => s && pdf(`${app.business.name} - ${title}`, s.head, s.rows)}>PDF</Button>
        <Button variant="outline" onClick={() => window.print()}>Print</Button>
      </PageHeader>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      {r.error && <p role="alert" className="text-sm text-danger">{r.error}</p>}
      <Card className="p-3">
        <h2 className="px-3 py-2 font-bold">{title} ({app.business.currency})</h2>
        {s ? <Table head={s.head} rows={s.rows} empty="No data for this period" /> : <Skeleton className="h-40" />}
      </Card>
    </>
  );
}
