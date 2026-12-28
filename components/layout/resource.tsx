'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Card, Skeleton, Table } from '@/components/ui/misc';
import { useApp } from '@/hooks/use-app';
import { useQuery } from '@/hooks/use-query';
import { supabase } from '@/lib/supabase/client';
import { csvText, download } from '@/lib/utils/export';
import { fromMinor, toBp, toMinor } from '@/lib/utils/money';

export type Row = Record<string, any>; // rows come straight from the database
export interface FieldDef {
  name: string; label: string; required?: boolean; help?: string;
  type?: 'text' | 'money' | 'percent' | 'number' | 'select' | 'textarea' | 'checkbox' | 'date' | 'image';
  options?: [string, string][] | { table: string; label: string };
  default?: string | boolean;
}
export interface Resource {
  table: string; singular: string; writePerm: string; fields: FieldDef[];
  columns: [string, (r: Row) => ReactNode][];
  select?: string; orderBy?: string; ascending?: boolean; search?: string; branchScoped?: boolean; filter?: Row; canEdit?: boolean; canDelete?: boolean;
}
export const friendly = (m: string) =>
  /duplicate key/.test(m) ? 'That value already exists.' : /row-level security|permission denied/.test(m) ? 'You are not allowed to do this (check role, plan and subscription).'
  : /foreign key/.test(m) ? 'This record is still in use elsewhere.' : /fetch/i.test(m) ? 'No internet connection.' : m;

const PAGE = 50;
export function ResourceManager(res: Resource) {
  const app = useApp();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [edit, setEdit] = useState<Row | null | 'new'>(null);
  const list = useQuery<Row[]>(() => {
    let query = supabase().from(res.table).select(res.select ?? '*', { count: 'exact' }).eq('business_id', app.business.id);
    if (res.branchScoped) query = query.eq('branch_id', app.branch.id);
    for (const [k, v] of Object.entries(res.filter ?? {})) query = query.eq(k, v);
    if (q && res.search) query = query.ilike(res.search, `%${q.replace(/[%_\\]/g, '\\$&')}%`);
    return query.order(res.orderBy ?? 'id', { ascending: res.ascending ?? true }).range(page * PAGE, page * PAGE + PAGE - 1) as any;
  }, [res.table, q, page, app.branch.id]);
  const writable = app.can(res.writePerm);

  async function remove(r: Row) {
    if (!confirm(`Delete this ${res.singular}?`)) return;
    const { error, count } = await supabase().from(res.table).delete({ count: 'exact' }).eq('id', r.id);
    if (error || !count) toast.error(friendly(error?.message ?? 'permission denied')); else { toast.success('Deleted'); void list.reload(); }
  }
  const exportCsv = () => {
    const keys = res.fields.filter((f) => f.type !== 'image').map((f) => f.name);
    download(`${res.table}.csv`, csvText(keys, (list.data ?? []).map((r) => keys.map((k) => {
      const f = res.fields.find((x) => x.name === k)!;
      return f.type === 'money' ? fromMinor(r[k] ?? 0) : String(r[k] ?? '');
    }))));
  };

  return (
    <Card className="p-3">
      <div className="mb-3 flex flex-wrap gap-2">
        {res.search && <Input aria-label="Search" placeholder={`Search ${res.singular}s…`} value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} className="max-w-xs" />}
        <div className="ml-auto flex gap-2">
          <Button variant="outline" onClick={exportCsv}><Download className="size-4" />CSV</Button>
          {writable && <Button onClick={() => setEdit('new')}><Plus className="size-4" />Add {res.singular}</Button>}
        </div>
      </div>
      {list.error && <p role="alert" className="p-3 text-sm text-danger">{list.error}</p>}
      {list.loading ? <div className="space-y-2">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10" />)}</div> : (
        <Table empty={`No ${res.singular}s yet`} head={[...res.columns.map((c) => c[0]), '']}
          rows={(list.data ?? []).map((r) => [...res.columns.map((c) => c[1](r)),
            writable && <div className="flex justify-end gap-1">
              {res.canEdit !== false && <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setEdit(r)}><Pencil className="size-4" /></Button>}
              {res.canDelete !== false && <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => remove(r)}><Trash2 className="size-4 text-danger" /></Button>}
            </div>])} />
      )}
      {list.count > PAGE && (
        <div className="mt-3 flex items-center justify-end gap-2 text-sm text-muted">
          {page * PAGE + 1}–{Math.min((page + 1) * PAGE, list.count)} of {list.count}
          <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
          <Button size="sm" variant="outline" disabled={(page + 1) * PAGE >= list.count} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
      <Modal open={edit !== null} onClose={() => setEdit(null)} title={`${edit === 'new' ? 'Add' : 'Edit'} ${res.singular}`}>
        {edit !== null && <ResourceForm res={res} row={edit === 'new' ? null : edit} onDone={() => { setEdit(null); void list.reload(); }} />}
      </Modal>
    </Card>
  );
}

function fieldSchema(f: FieldDef) {
  if (f.type === 'checkbox') return z.boolean();
  let s: z.ZodType<string> = z.string();
  if (f.required) s = z.string().trim().min(1, `${f.label} is required`);
  if (f.type === 'money') s = s.refine((v) => (!v && !f.required) || toMinor(v) !== null, 'Enter an amount such as 250 or 99.50');
  if (f.type === 'percent') s = s.refine((v) => !v || (toBp(v) !== null && toBp(v)! <= 10000), 'Enter a percentage from 0 to 100');
  if (f.type === 'number') s = s.refine((v) => !v || Number.isFinite(Number(v)), 'Enter a number');
  return s;
}

function ResourceForm({ res, row, onDone }: { res: Resource; row: Row | null; onDone: () => void }) {
  const app = useApp();
  const [uploading, setUploading] = useState(false);
  const initial = Object.fromEntries(res.fields.map((f) => {
    const v = row?.[f.name];
    if (f.type === 'checkbox') return [f.name, row ? Boolean(v) : Boolean(f.default)];
    if (v === null || v === undefined) return [f.name, row ? '' : String(f.default ?? '')];
    return [f.name, f.type === 'money' || f.type === 'percent' ? fromMinor(v) : String(v)];
  }));
  const form = useForm<Record<string, any>>({ resolver: zodResolver(z.object(Object.fromEntries(res.fields.map((f) => [f.name, fieldSchema(f)])))), defaultValues: initial });
  const refs = useQuery<Record<string, [string, string][]>>(async () => {
    const out: Record<string, [string, string][]> = {};
    for (const f of res.fields) {
      if (!f.options || Array.isArray(f.options)) continue;
      const { table, label } = f.options;
      const { data, error } = await supabase().from(table).select(`id,${label}`).eq('business_id', app.business.id).order(label).limit(1000);
      if (error) return { data: null, error };
      out[f.name] = (data as unknown as Row[]).map((r) => [r.id, r[label]]);
    }
    return { data: out, error: null };
  }, []);

  const save = form.handleSubmit(async (values) => {
    const body: Row = {};
    for (const f of res.fields) {
      const v = values[f.name];
      if (f.type === 'checkbox') body[f.name] = v;
      else if (v === '' || v === undefined) { if (row) body[f.name] = null; }
      else body[f.name] = f.type === 'money' ? toMinor(v) : f.type === 'percent' ? toBp(v) : f.type === 'number' ? Number(v) : v;
    }
    const sb = supabase();
    const { error, count } = row
      ? await sb.from(res.table).update(body, { count: 'exact' }).eq('id', row.id)
      : await sb.from(res.table).insert({ ...body, ...res.filter, business_id: app.business.id, ...(res.branchScoped && { branch_id: app.branch.id }) }, { count: 'exact' });
    if (error || count === 0) { toast.error(friendly(error?.message ?? 'permission denied')); return; }
    toast.success('Saved'); onDone();
  });

  async function upload(file: File | undefined, name: string) {
    if (!file) return;
    if (file.size > 2_000_000 || !/^image\/(png|jpeg|webp)$/.test(file.type)) { toast.error('Use a PNG, JPG or WebP under 2 MB'); return; }
    setUploading(true);
    const path = `${app.business.id}/${crypto.randomUUID()}.${file.type.split('/')[1]}`;
    const bucket = supabase().storage.from('product-images');
    const { error } = await bucket.upload(path, file);
    setUploading(false);
    if (error) toast.error(friendly(error.message)); else form.setValue(name, bucket.getPublicUrl(path).data.publicUrl);
  }

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2" noValidate>
      {res.fields.map((f) => {
        const err = form.formState.errors[f.name]?.message as string | undefined;
        const wide = f.type === 'textarea' || f.type === 'image' ? 'sm:col-span-2' : '';
        if (f.type === 'checkbox') return (
          <label key={f.name} className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" className="size-4 accent-[#123C32]" {...form.register(f.name)} />{f.label}{f.help && <span className="font-normal text-muted">— {f.help}</span>}</label>
        );
        const opts = Array.isArray(f.options) ? f.options : refs.data?.[f.name];
        return (
          <div key={f.name} className={wide}>
            <Field label={f.label + (f.required ? ' *' : '')} error={err} help={f.help}>
              {f.options ? (
                // re-mounts once options arrive so the saved value is selected
                <Select key={opts ? 'ready' : 'loading'} {...form.register(f.name)}><option value="">{f.required ? 'Choose…' : '— none —'}</option>{opts?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
              ) : f.type === 'textarea' ? <Textarea {...form.register(f.name)} />
                : f.type === 'image' ? <><Input type="file" accept="image/png,image/jpeg,image/webp" className="pt-1.5" onChange={(e) => upload(e.target.files?.[0], f.name)} /><Input placeholder="or paste an image URL" {...form.register(f.name)} className="mt-2" /></>
                : <Input type={f.type === 'date' ? 'date' : 'text'} inputMode={['money', 'number', 'percent'].includes(f.type ?? '') ? 'decimal' : undefined} {...form.register(f.name)} />}
            </Field>
          </div>
        );
      })}
      <Button type="submit" className="sm:col-span-2" disabled={form.formState.isSubmitting || uploading}>{uploading ? 'Uploading…' : form.formState.isSubmitting ? 'Saving…' : 'Save'}</Button>
    </form>
  );
}
