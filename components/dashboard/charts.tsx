'use client';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty } from '@/components/ui/misc';

const COLORS = ['#1F7A55', '#C6A66B', '#4C7FB8', '#B4604A'];
const tip = { contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--fg)' } };
export function SalesChart({ data, money }: { data: { day: string; sales: number }[]; money: (v: number) => string }) {
  if (!data.length) return <Empty title="No sales in this period" />;
  const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const;
  const Chart = data.length > 1 ? AreaChart : BarChart;
  return (
    <ResponsiveContainer width="100%" height={260}>
      <Chart data={data} margin={{ left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="day" {...axis} /><YAxis {...axis} tickFormatter={(v) => `${Math.round(v / 100).toLocaleString()}`} />
        <Tooltip {...tip} formatter={(v) => [money(Number(v)), 'Sales']} />
        {data.length > 1 ? <Area dataKey="sales" stroke="#1F7A55" strokeWidth={2.5} fill="#1F7A55" fillOpacity={0.12} /> : <Bar dataKey="sales" fill="#1F7A55" radius={8} maxBarSize={70} />}
      </Chart>
    </ResponsiveContainer>
  );
}
export function PaymentChart({ data, money }: { data: { method: string; amount: number }[]; money: (v: number) => string }) {
  if (!data.length) return <Empty title="No payments yet" />;
  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <PieChart><Pie data={data} dataKey="amount" nameKey="method" innerRadius={55} outerRadius={85} paddingAngle={data.length > 1 ? 3 : 0} stroke="none">{data.map((d, i) => <Cell key={d.method} fill={COLORS[i % 4]} />)}</Pie><Tooltip {...tip} formatter={(v) => money(Number(v))} /></PieChart>
      </ResponsiveContainer>
      <ul className="space-y-1 text-sm">{data.map((d, i) => <li key={d.method} className="flex justify-between capitalize"><span className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: COLORS[i % 4] }} />{d.method}</span><span className="tabular">{money(d.amount)}</span></li>)}</ul>
    </div>
  );
}
