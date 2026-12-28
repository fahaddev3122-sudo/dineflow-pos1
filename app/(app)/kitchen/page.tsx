'use client';
import { Maximize2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Empty, PageHeader } from '@/components/ui/misc';
import { friendly } from '@/components/layout/resource';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { cn } from '@/lib/utils/cn';

const COLS = [['pending', 'Pending', 'Start cooking', 'preparing'], ['preparing', 'Preparing', 'Mark ready', 'ready'], ['ready', 'Ready', 'Complete', 'completed']] as const;

export default function Kitchen() {
  const app = useApp();
  const [now, setNow] = useState(0);
  const [showDone, setShowDone] = useState(false);
  const list = useQuery<any[]>(() => supabase().from('kitchen_orders').select('*').eq('branch_id', app.branch.id)
    .in('status', showDone ? ['completed'] : ['pending', 'preparing', 'ready']).order('created_at', { ascending: !showDone }).limit(60), [app.branch.id, showDone]);
  const reload = list.reload;
  useEffect(() => {
    setNow(Date.now());
    const sb = supabase();
    const channel = sb.channel(`kds-${app.branch.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'kitchen_orders', filter: `branch_id=eq.${app.branch.id}` }, () => void reload()).subscribe();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(() => void reload(), 15_000); // backup if the live connection drops
    return () => { clearInterval(tick); clearInterval(poll); void sb.removeChannel(channel); };
  }, [app.branch.id, reload]);

  async function move(id: string, status: string) {
    const { error } = await supabase().rpc('set_kitchen_status', { p_id: id, p_status: status });
    if (error) toast.error(friendly(error.message)); else void reload();
  }
  const age = (at: string) => Math.max(0, Math.floor((now - new Date(at).getTime()) / 1000));
  const Ticket = ({ k, action, next }: { k: any; action?: string; next?: string }) => (
    <article className={cn('rounded-2xl border-2 bg-card p-4', !showDone && age(k.created_at) > 900 ? 'border-danger' : age(k.created_at) > 480 && !showDone ? 'border-warn' : '')}>
      <header className="flex items-center justify-between"><span className="font-display text-3xl font-extrabold">#{k.order_no}</span>{!showDone && now > 0 && <span className="text-xl font-bold tabular">{Math.floor(age(k.created_at) / 60)}:{String(age(k.created_at) % 60).padStart(2, '0')}</span>}</header>
      <p className="text-lg text-muted">{k.label}</p>
      <ul className="my-3 space-y-2">{k.items.map((i: any, n: number) => (
        <li key={n} className="text-xl font-semibold">{i.qty}× {i.name}{i.variant && ` (${i.variant})`}
          {i.modifiers?.length > 0 && <span className="block text-base text-muted">+ {i.modifiers.join(', ')}</span>}
          {i.note && <span className="block rounded-lg bg-warn/20 px-2 py-1 text-base">⚠ {i.note}</span>}</li>))}</ul>
      {action && <Button size="lg" className="h-14 w-full text-lg" onClick={() => move(k.id, next!)}>{action}</Button>}
    </article>
  );
  return (
    <>
      <PageHeader title="Kitchen display" description="Live when online. Orders taken on an offline till appear after it reconnects.">
        <Button variant="outline" onClick={() => setShowDone(!showDone)}>{showDone ? 'Active orders' : 'Completed'}</Button>
        <Button variant="outline" onClick={() => void document.documentElement.requestFullscreen?.()}><Maximize2 className="size-4" />Full screen</Button>
      </PageHeader>
      {(!app.online || list.error) && <p role="alert" className="rounded-xl bg-warn/15 p-4 text-lg font-semibold text-warn">No connection. New orders are not arriving on this screen.</p>}
      {showDone ? <div className="grid gap-4 md:grid-cols-3">{list.data?.map((k) => <Ticket key={k.id} k={k} />)}</div> : (
        <div className="grid gap-4 md:grid-cols-3">
          {COLS.map(([status, title, action, next]) => {
            const items = (list.data ?? []).filter((k) => k.status === status);
            return <section key={status} className="space-y-3 rounded-3xl bg-soft p-3"><h2 className="px-2 text-xl font-bold">{title} ({items.length})</h2>{!items.length && <Empty title="Nothing here" />}{items.map((k) => <Ticket key={k.id} k={k} action={action} next={next} />)}</section>;
          })}
        </div>
      )}
    </>
  );
}
