import { BarChart3, Boxes, Building2, ChefHat, CloudOff, Armchair, Printer, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';

export const FEATURES = [
  { icon: CloudOff, title: 'Offline-first billing', text: 'Sell, take cash and print receipts with no internet. Sales upload once when the connection returns.' },
  { icon: Armchair, title: 'Restaurant management', text: 'Floor areas, table status, transfers, merging, waiters, held orders and split bills.' },
  { icon: ChefHat, title: 'Kitchen management', text: 'A large-type kitchen display with timers, notes and live updates.' },
  { icon: Boxes, title: 'Inventory management', text: 'Recipes deduct ingredients on every paid order, with purchases, wastage and batch expiry.' },
  { icon: Building2, title: 'Multi-branch support', text: 'Separate stock, tables, staff access and performance for every location.' },
  { icon: BarChart3, title: 'Analytics', text: 'Sales, products, employees, payments, expenses and estimated profit, exportable to CSV and PDF.' },
  { icon: Users, title: 'Staff and customers', text: 'Role-based permissions, activity logs, customer history and loyalty points.' },
  { icon: Printer, title: 'Works with your hardware', text: '58 mm and 80 mm receipts, keyboard barcode scanners, tablets and touch screens.' },
  { icon: ShieldCheck, title: 'Your data stays yours', text: 'Every business is isolated by database row-level security.' },
];
export const FeatureGrid = () => (
  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {FEATURES.map(({ icon: Icon, title, text }) => <Card key={title} className="transition hover:-translate-y-0.5 hover:border-gold"><Icon className="size-6 text-accent" /><h3 className="mt-3 font-bold">{title}</h3><p className="mt-1 text-sm text-muted">{text}</p></Card>)}
  </div>
);
export function Page({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return <main className="mx-auto max-w-6xl space-y-8 px-4 pt-14"><header className="max-w-2xl"><h1 className="text-4xl font-extrabold">{title}</h1>{intro && <p className="mt-3 text-lg text-muted">{intro}</p>}</header>{children}</main>;
}
export function Cta() {
  return (
    <div className="rounded-3xl bg-[#123C32] p-10 text-center text-white">
      <h2 className="text-3xl font-extrabold">Ready to run your counter on DineFlow?</h2>
      <div className="mt-6 flex flex-wrap justify-center gap-3"><Button asChild size="lg" variant="gold"><Link href="/register">Start Free Trial</Link></Button><Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10"><Link href="/contact">Contact Sales</Link></Button></div>
    </div>
  );
}
