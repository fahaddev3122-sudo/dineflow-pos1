'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { friendly, ResourceManager } from '@/components/layout/resource';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Select } from '@/components/ui/form';
import { Badge, Card, Empty, PageHeader, Table, Tabs } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';

const ROLES: [string, string][] = [['manager', 'Manager'], ['cashier', 'Cashier'], ['waiter', 'Waiter'], ['kitchen', 'Kitchen Staff'], ['inventory', 'Inventory Manager']];
function Team() {
  const app = useApp();
  const members = useQuery<any[]>(() => supabase().from('memberships').select('*, profiles(full_name,email)').eq('business_id', app.business.id).order('created_at') as any, []);
  const perms = useQuery<any[]>(() => supabase().from('permissions').select('*').order('key'), []);
  const rolePerms = useQuery<any[]>(() => supabase().from('role_permissions').select('*'), []);
  const [sel, setSel] = useState<any>(null);
  const advanced = app.subscription.features.includes('advanced_permissions');
  async function update(id: string, patch: Record<string, unknown>) {
    const { error, data } = await supabase().from('memberships').update(patch).eq('id', id).select();
    if (error || !data?.length) toast.error(friendly(error?.message ?? 'permission denied'));
    else { setSel((s: any) => (s ? { ...s, ...patch } : s)); void members.reload(); }
  }
  const has = (m: any, p: string) => m.permission_overrides[p] ?? rolePerms.data?.some((r) => r.role_key === m.role_key && r.permission_key === p) ?? false;
  return (
    <Card className="p-3">
      <Table head={['Name', 'Email', 'Role', 'Branches', 'State', '']} rows={(members.data ?? []).map((m) => [m.profiles?.full_name ?? '—', m.profiles?.email, <Badge key="r">{m.role_key}</Badge>,
        m.branch_ids ? m.branch_ids.map((b: string) => app.branches.find((x) => x.id === b)?.name).join(', ') : 'All', <Badge key="s" tone={m.active ? 'ok' : 'danger'}>{m.active ? 'active' : 'disabled'}</Badge>,
        m.role_key !== 'owner' && <Button key="e" size="sm" variant="outline" onClick={() => setSel(m)}>Manage</Button>])} />
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.profiles?.email ?? ''}>
        {sel && <div className="space-y-4">
          <Field label="Role"><Select value={sel.role_key} onChange={(e) => update(sel.id, { role_key: e.target.value })}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          <Field label="Branch access"><Select value={sel.branch_ids?.[0] ?? ''} onChange={(e) => update(sel.id, { branch_ids: e.target.value ? [e.target.value] : null })}><option value="">All branches</option>{app.branches.map((b) => <option key={b.id} value={b.id}>{b.name} only</option>)}</Select></Field>
          {advanced && app.role === 'owner' ? <fieldset><legend className="mb-2 text-sm font-medium">Fine-grained permissions</legend><div className="grid grid-cols-2 gap-1.5">{perms.data?.map((p) => <label key={p.key} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#123C32]" checked={has(sel, p.key)} onChange={(e) => update(sel.id, { permission_overrides: { ...sel.permission_overrides, [p.key]: e.target.checked } })} />{p.label}</label>)}</div></fieldset>
            : <p className="text-sm text-muted">Per-person permissions are available on the Enterprise plan.</p>}
          <Button variant={sel.active ? 'danger' : 'primary'} className="w-full" onClick={() => update(sel.id, { active: !sel.active })}>{sel.active ? 'Disable access' : 'Restore access'}</Button>
        </div>}
      </Modal>
    </Card>
  );
}
function Activity() {
  const app = useApp();
  const q = useQuery<any[]>(() => supabase().from('audit_logs').select('*').eq('business_id', app.business.id).order('created_at', { ascending: false }).limit(200), []);
  const names = useQuery<any[]>(() => supabase().from('profiles').select('id,email'), []);
  return <Card className="p-3"><Table head={['Time', 'User', 'Action', 'Record']} rows={(q.data ?? []).map((a) => [new Date(a.created_at).toLocaleString(), names.data?.find((n) => n.id === a.user_id)?.email ?? '—', a.action, a.entity])} /></Card>;
}
export default function Staff() {
  const app = useApp();
  const [tab, setTab] = useState<'team' | 'invite' | 'log'>('team');
  if (!app.can('staff.manage')) return <Empty title="Only the owner can manage staff" />;
  return (
    <>
      <PageHeader title="Staff & permissions" />
      <Tabs tabs={[['team', 'Team'], ['invite', 'Invitations'], ['log', 'Activity log']] as const} value={tab} onChange={setTab} />
      {tab === 'team' && <Team />}
      {tab === 'log' && <Activity />}
      {tab === 'invite' && (!app.subscription.features.includes('employees') ? <Empty title="Employee accounts are not in your plan" hint="Upgrade to Professional or Enterprise." /> : <>
        <p className="rounded-xl bg-soft p-3 text-sm">Add the person's email, then ask them to register at <b>/register</b> with exactly that email. No email is sent automatically by this screen.</p>
        <ResourceManager table="invitations" singular="invitation" writePerm="staff.manage" orderBy="created_at" ascending={false} canEdit={false}
          fields={[{ name: 'email', label: 'Email (lowercase)', required: true }, { name: 'role_key', label: 'Role', required: true, options: ROLES }]}
          columns={[['Email', (r) => r.email], ['Role', (r) => r.role_key], ['State', (r) => (r.accepted_at ? 'Joined' : 'Waiting')]]} />
      </>)}
    </>
  );
}
