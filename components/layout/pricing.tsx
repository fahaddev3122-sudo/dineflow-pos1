import { createClient } from '@supabase/supabase-js';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/misc';
import { isConfigured, SUPABASE_KEY, SUPABASE_URL } from '@/lib/supabase/config';
import { formatMoney } from '@/lib/utils/money';

interface Plan { code: string; name: string; description: string; monthly_price_minor: number; yearly_price_minor: number; trial_days: number; max_branches: number; max_devices: number; max_users: number; features: string[] }
const DEFAULTS: Plan[] = [
  { code: 'starter', name: 'Starter', description: 'Single branch, basic POS and reports', monthly_price_minor: 100000, yearly_price_minor: 1000000, trial_days: 14, max_branches: 1, max_devices: 2, max_users: 3, features: ['pos', 'reports'] },
  { code: 'professional', name: 'Professional', description: 'Inventory, employees and multiple devices', monthly_price_minor: 175000, yearly_price_minor: 1750000, trial_days: 14, max_branches: 1, max_devices: 8, max_users: 25, features: ['pos', 'reports', 'inventory', 'employees', 'advanced_pos'] },
  { code: 'enterprise', name: 'Business', description: 'For growing teams and multi-branch operations', monthly_price_minor: 250000, yearly_price_minor: 2500000, trial_days: 14, max_branches: 25, max_devices: 100, max_users: 500, features: ['pos', 'reports', 'inventory', 'employees', 'advanced_pos', 'multi_branch', 'advanced_analytics', 'advanced_permissions', 'priority_support'] },
];
/** Shows the prices set in the Super Admin panel; built-in defaults until Supabase is connected. */
export async function PricingCards() {
  let plans = DEFAULTS;
  if (isConfigured) {
    const { data } = await createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: (u, o) => fetch(u, { ...o, next: { revalidate: 300 } }) } }).from('plans').select('*').eq('active', true).order('sort');
    if (data?.length) plans = data as Plan[];
  }
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {plans.map((p) => (
        <Card key={p.code} className={p.code === 'professional' ? 'pricing-featured border-2 border-gold' : 'pricing-card'}>
          <h3 className="text-lg font-bold">{p.name}</h3><p className="text-sm text-muted">{p.description}</p>
          <p className="mt-4 font-display text-3xl font-extrabold">{formatMoney(p.monthly_price_minor)}<span className="text-sm font-medium text-muted">/month</span></p>
          <p className="text-sm text-muted">or {formatMoney(p.yearly_price_minor)} per year · {p.trial_days}-day free trial</p>
          <ul className="my-5 space-y-2 text-sm">
            {[`${p.max_branches} branch${p.max_branches > 1 ? 'es' : ''}`, `${p.max_devices} devices`, `${p.max_users} user accounts`, ...p.features.map((f) => f.replace(/_/g, ' '))].map((x) => <li key={x} className="flex gap-2 first-letter:capitalize"><Check className="size-4 shrink-0 text-ok" /><span className="first-letter:uppercase">{x}</span></li>)}
          </ul>
          <Button asChild className="w-full"><Link href="/register">Start Free Trial</Link></Button>
        </Card>
      ))}
    </div>
  );
}
