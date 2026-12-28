'use client';
import { useState } from 'react';
import { ResourceManager } from '@/components/layout/resource';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { PageHeader, Table } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';

function History({ id }: { id: string }) {
  const app = useApp();
  const q = useQuery<any[]>(() => supabase().from('orders').select('id,receipt_no,total_minor,status,client_created_at').eq('customer_id', id).order('client_created_at', { ascending: false }).limit(50), [id]);
  return <Table empty="No orders yet" head={['Receipt', 'Date', 'Total', 'Status']} rows={(q.data ?? []).map((o) => [o.receipt_no, new Date(o.client_created_at).toLocaleDateString(), app.money(o.total_minor), o.status])} />;
}
export default function Customers() {
  const app = useApp();
  const [sel, setSel] = useState<any>(null);
  return (
    <>
      <PageHeader title="Customers" description="Loyalty points are added automatically on paid orders." />
      <ResourceManager table="customers" singular="customer" writePerm="customers.manage" orderBy="name" search="name"
        fields={[{ name: 'name', label: 'Name', required: true }, { name: 'phone', label: 'Phone' }, { name: 'email', label: 'Email' }, { name: 'address', label: 'Address' }, { name: 'notes', label: 'Notes', type: 'textarea' }]}
        columns={[['Name', (r) => r.name], ['Phone', (r) => r.phone ?? '—'], ['Orders', (r) => r.order_count], ['Total purchases', (r) => app.money(r.total_spent_minor)], ['Points', (r) => r.loyalty_points],
          ['History', (r) => <Button size="sm" variant="outline" onClick={() => setSel(r)}>View</Button>]]} />
      <Modal wide open={!!sel} onClose={() => setSel(null)} title={sel?.name ?? ''}>{sel && <History id={sel.id} />}</Modal>
    </>
  );
}
