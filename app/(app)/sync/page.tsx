'use client';
import { Button } from '@/components/ui/button';
import { Badge, Card, PageHeader, Table } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { download } from '@/lib/utils/export';

export default function SyncPage() {
  const app = useApp();
  const events = useQuery<any[]>(() => supabase().from('sync_events').select('*').eq('business_id', app.business.id).neq('event', 'order_synced').order('created_at', { ascending: false }).limit(50), []);
  return (
    <>
      <PageHeader title="Sync status" description="Sales are stored on this device first, then uploaded exactly once.">
        <Button variant="outline" onClick={() => download('dineflow-queue-backup.json', JSON.stringify(app.queue, null, 2), 'application/json')}>Export backup</Button>
        <Button disabled={!app.online} onClick={() => app.syncNow(true)}>Sync now</Button>
      </PageHeader>
      <Card className="p-3">
        <h2 className="px-3 py-2 font-bold">This device</h2>
        <Table empty="No sales recorded on this device yet" head={['Reference', 'Time', 'Amount', 'Status', 'Details', '']}
          rows={app.queue.slice(0, 200).map((o) => [o.label, new Date(o.createdAt).toLocaleString(), app.money(o.total),
            <Badge key="s" tone={o.status === 'synced' ? 'ok' : o.status === 'rejected' ? 'danger' : 'warn'}>{o.status === 'rejected' ? 'needs review' : o.status}</Badge>,
            <span key="e" className="text-xs text-muted">{o.error ?? (o.serverOrderNo ? `Order #${o.serverOrderNo}` : '')}</span>,
            o.status === 'rejected' || o.status === 'failed' ? <Button key="r" size="sm" variant="outline" onClick={() => app.retry(o)}>Retry</Button> : null])} />
      </Card>
      {app.can('orders.view') && (
        <Card className="p-3">
          <h2 className="px-3 py-2 font-bold">Conflicts and warnings (all devices)</h2>
          {events.error ? <p className="p-3 text-sm text-muted">{events.error}</p> : (
            <Table empty="No conflicts" head={['Time', 'Type', 'Details']} rows={(events.data ?? []).map((e) => [new Date(e.created_at).toLocaleString(), e.event.replace(/_/g, ' '), <code key="d" className="text-xs">{JSON.stringify(e.detail).slice(0, 200)}</code>])} />
          )}
        </Card>
      )}
    </>
  );
}
