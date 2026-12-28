'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { Logo } from '@/components/layout/brand';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { Card } from '@/components/ui/misc';
import { supabase } from '@/lib/supabase/client';
import { businessSchema } from '@/lib/validation/schemas';

export default function Onboarding() {
  const form = useForm<z.infer<typeof businessSchema>>({ resolver: zodResolver(businessSchema), defaultValues: { name: '', type: 'restaurant', branch: 'Main Branch', plan: 'professional' } });
  // invited staff should join their employer instead of creating a business
  useEffect(() => { void supabase().rpc('accept_invitations').then(({ data }) => { if (data) window.location.assign('/pos'); }); }, []);
  const submit = form.handleSubmit(async (v) => {
    const { error } = await supabase().rpc('register_business', { p_name: v.name, p_type: v.type, p_branch: v.branch, p_plan: v.plan });
    if (error) return void toast.error(error.message);
    window.location.assign('/dashboard');
  });
  const err = form.formState.errors;
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md space-y-6 text-center"><Logo />
        <Card className="text-left"><form onSubmit={submit} className="space-y-4">
          <h1 className="text-xl font-bold">Set up your business</h1>
          <Field label="Business name" error={err.name?.message}><Input {...form.register('name')} /></Field>
          <Field label="Business type"><Select {...form.register('type')}><option value="restaurant">Restaurant</option><option value="cafe">Cafe</option><option value="fast_food">Fast food</option><option value="bakery">Bakery</option><option value="grocery">Grocery store</option><option value="retail">Retail shop</option></Select></Field>
          <Field label="First branch"><Input {...form.register('branch')} /></Field>
          <Field label="Plan for your free trial"><Select {...form.register('plan')}><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></Select></Field>
          <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>Start free trial</Button>
        </form></Card>
      </div>
    </main>
  );
}
