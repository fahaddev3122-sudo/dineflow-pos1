import { Inbox } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('rounded-2xl border bg-card p-5 shadow-[0_1px_2px_rgba(16,40,32,.04)]', className)} {...p} />;
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn('animate-pulse rounded-xl bg-soft', className)} />;
export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <span className="rounded-2xl bg-soft p-3 text-accent"><Inbox className="size-6" /></span>
      <p className="font-semibold">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted">{hint}</p>}
      {action}
    </div>
  );
}
const tones = { neutral: 'bg-soft text-muted', ok: 'bg-ok/15 text-ok', warn: 'bg-warn/15 text-warn', danger: 'bg-danger/15 text-danger' };
export const Badge = ({ tone = 'neutral', children }: { tone?: keyof typeof tones; children: ReactNode }) =>
  <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold capitalize', tones[tone])}>{children}</span>;
export function Table({ head, rows, empty = 'Nothing here yet' }: { head: ReactNode[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <Empty title={empty} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b text-left text-xs uppercase tracking-wide text-muted">{head.map((h, i) => <th key={i} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b last:border-0 hover:bg-soft/60">{r.map((c, j) => <td key={j} className="px-3 py-2.5 align-middle tabular">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
export function Stat({ label, value, hint, icon }: { label: string; value: string | number; hint?: string; icon?: ReactNode }) {
  return (
    <Card className="rise">
      <div className="flex items-center justify-between text-muted"><span className="text-sm">{label}</span>{icon}</div>
      <p className="mt-2 font-display text-2xl font-bold tabular">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="no-print flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1">
      {tabs.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={k === value} onClick={() => onChange(k)}
          className={cn('whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium cursor-pointer', k === value ? 'bg-brand text-brand-fg' : 'text-muted hover:bg-soft')}>{label}</button>
      ))}
    </div>
  );
}
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold">{title}</h1>{description && <p className="text-sm text-muted">{description}</p>}</div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
