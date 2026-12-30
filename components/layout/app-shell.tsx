'use client';
import { BarChart3, Boxes, ChefHat, CloudOff, CreditCard, LayoutDashboard, LogOut, Menu, ReceiptText, RefreshCw, Settings, ShoppingCart, Armchair, Users, UserCog, UtensilsCrossed, Wallet, Wifi, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { AppProvider, useApp } from '@/hooks/use-app';
import { clearContext } from '@/lib/auth/context';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils/cn';
import { Logo } from './brand';
import { ThemeToggle } from './theme';
import { Skeleton } from '@/components/ui/misc';

const NAV = [
  ['/dashboard', 'Dashboard', LayoutDashboard, 'reports.view'], ['/pos', 'POS', ShoppingCart, 'pos.sell'],
  ['/orders', 'Orders', ReceiptText, 'orders.view'], ['/tables', 'Tables', Armchair, 'tables.view', 'tables'],
  ['/kitchen', 'Kitchen', ChefHat, 'kitchen.view', 'kitchen'], ['/menu', 'Menu', UtensilsCrossed, 'menu.manage'],
  ['/inventory', 'Inventory', Boxes, 'inventory.view', 'inventory'], ['/customers', 'Customers', Users, 'customers.view'],
  ['/expenses', 'Cash & expenses', Wallet, 'cash.manage'], ['/reports', 'Reports', BarChart3, 'reports.view'],
  ['/staff', 'Staff', UserCog, 'staff.manage'], ['/settings', 'Settings', Settings, 'settings.manage'],
  ['/sync', 'Sync status', RefreshCw, null],
] as const;

function Shell({ children }: { children: ReactNode }) {
  const app = useApp();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const waiting = app.queue.filter((o) => o.status !== 'synced').length;
  const rejected = app.queue.filter((o) => o.status === 'rejected').length;

  async function signOut() {
    if (waiting && !confirm(`${waiting} sale(s) have not synced yet. They stay on this device and sync when someone from this business signs in. Sign out anyway?`)) return;
    await supabase().auth.signOut({ scope: 'local' });
    clearContext();
    window.location.assign('/login');
  }
  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
      {NAV.filter(([, , , perm, mod]) => (!perm || app.can(perm)) && (!mod || app.business.modules.includes(mod))).map(([href, label, Icon]) => {
        const cls = cn('group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold tracking-[.005em] transition-all duration-200', path === href ? 'bg-white/[.13] text-white shadow-inner' : 'text-white/65 hover:bg-white/[.07] hover:text-white');
        const body = <><Icon className={cn('size-[18px]', path === href && 'text-gold')} />{label}
          {href === '/sync' && waiting > 0 && <span className="ml-auto rounded-full bg-gold px-2 text-xs font-bold text-[#18211F]">{waiting}</span>}</>;
        // a full page load lets the service worker answer while offline
        return app.online
          ? <Link key={href} href={href} onClick={() => setOpen(false)} className={cls}>{body}</Link>
          : <a key={href} href={href} className={cls}>{body}</a>;
      })}
      {app.isSuperAdmin && <Link href="/super-admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gold"><CreditCard className="size-[18px]" />Super Admin</Link>}
    </nav>
  );
  return (
    <div className="min-h-screen lg:pl-60 print:pl-0">
      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn('no-print fixed inset-y-0 left-0 z-40 flex w-[min(82vw,272px)] flex-col border-r border-white/10 bg-[linear-gradient(160deg,#123c32_0%,#0d2b23_100%)] shadow-2xl transition-transform duration-300 lg:w-60 lg:shadow-none lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
        <div className="flex h-16 items-center justify-between px-4"><Logo light /><button className="text-white lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)}><X /></button></div>
        {nav}
        <div className="border-t border-white/10 p-3 text-white">
          <p className="truncate text-sm font-semibold">{app.business.name}</p>
          <p className="truncate text-xs text-white/55">{app.name || app.email} · {app.role}</p>
          <button onClick={signOut} className="mt-2 flex items-center gap-2 text-sm text-white/70 hover:text-white cursor-pointer"><LogOut className="size-4" />Sign out</button>
        </div>
      </aside>
      <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-bg/90 px-4 backdrop-blur">
        <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button>
        <select aria-label="Branch" value={app.branch.id} onChange={(e) => app.setBranch(e.target.value)} className="h-9 max-w-44 rounded-xl border bg-card px-2 text-sm font-medium">
          {app.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/sync" className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold', !app.online ? 'bg-warn/15 text-warn' : rejected ? 'bg-danger/15 text-danger' : 'bg-ok/15 text-ok')}>
            {app.online ? <Wifi className="size-3.5" /> : <CloudOff className="size-3.5" />}
            {!app.online ? `Offline · ${waiting} queued` : rejected ? `${rejected} need review` : waiting ? `Syncing ${waiting}` : 'Online'}
          </Link>
          <ThemeToggle />
        </div>
      </header>
      {!app.subscriptionOk && (
        <div role="alert" className="no-print bg-danger/15 px-4 py-2 text-center text-sm font-medium text-danger">
          {app.business.status === 'suspended' ? 'This account is suspended.' : 'Your subscription has expired.'} Contact DineFlow to renew. Your data is kept.
        </div>
      )}
      <main key={app.branch.id} className="app-page mx-auto max-w-[1500px] space-y-5 p-4 sm:p-5 lg:p-7">{children}</main>
    </div>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AppProvider fallback={<div className="mx-auto max-w-5xl space-y-4 p-8"><Skeleton className="h-10 w-48" /><div className="grid gap-4 sm:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div><Skeleton className="h-72" /></div>}>
      <Shell>{children}</Shell>
    </AppProvider>
  );
}
